"use client";

import { useMemo, useState } from "react";
import { formatListeningStats } from "@/lib/spotifyStats";
import { selectRecordTrack } from "@/lib/spotifyLeadTrack";

import { useHomeListening } from "./HomeListening";

function SpotifyGlyph() {
  return (
    <svg
      className="spotify-logo"
      viewBox="0 0 168 168"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="84" cy="84" r="84" fill="#1DB954" />
      <path
        d="M121.11 114.64c-1.78 2.93-5.61 3.85-8.54 2.07-23.4-14.3-52.86-17.54-87.58-9.61-3.35.77-6.69-1.33-7.46-4.68-.77-3.35 1.33-6.69 4.68-7.46 37.95-8.67 70.56-5.02 96.84 11.04 2.93 1.78 3.85 5.6 2.06 8.53z"
        fill="#fff"
      />
      <path
        d="M133.31 87.89c-2.24 3.63-6.99 4.77-10.62 2.53-26.79-16.47-67.67-21.25-99.37-11.62-4.12 1.25-8.48-1.07-9.73-5.18-1.25-4.12 1.07-8.47 5.18-9.73 36.22-11 81.27-5.66 112.1 13.28 3.63 2.24 4.76 6.99 2.44 10.72z"
        fill="#fff"
      />
      <path
        d="M134.35 60.02C102.22 40.95 49.2 39.2 18.49 48.52c-4.94 1.5-10.16-1.29-11.66-6.23-1.5-4.94 1.29-10.16 6.23-11.66 35.06-10.65 93.39-8.58 130.86 13.66 4.43 2.63 5.88 8.36 3.25 12.79-2.62 4.33-8.35 5.87-12.82 2.94z"
        fill="#fff"
      />
    </svg>
  );
}

function formatRetryDelay(ms: number) {
  if (ms < 60_000) {
    return `${Math.round(ms / 1000)}s`;
  }

  return `${Math.round(ms / 60_000)}m`;
}

function formatCheckedAt(isoDate: string) {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return "just now";
  }

  return parsed.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit"
  });
}

function formatPlayedAt(isoDate: string | null) {
  if (!isoDate) {
    return null;
  }

  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit"
  });
}

function formatTrackLine(trackName: string, artists: string[]) {
  if (artists.length === 0) {
    return trackName;
  }

  return `${trackName} — ${artists.join(", ")}`;
}

export default function SpotifyNowPlaying() {
  const { data, isLoading, hasError: error, retryDelay: delayMs } = useHomeListening();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [artistsOpen, setArtistsOpen] = useState(false);
  const leadTrack = selectRecordTrack(data);

  const trackLine = useMemo(() => {
    if (data?.nowPlaying) {
      const line = formatTrackLine(data.nowPlaying.trackName, data.nowPlaying.artists);
      return data.isPlaying ? line : `Paused: ${line}`;
    }

    if (leadTrack) {
      return `Last played: ${formatTrackLine(
        leadTrack.trackName,
        leadTrack.artists
      )}`;
    }

    return isLoading
      ? "Loading Spotify listening activity..."
      : "Nothing is currently playing.";
  }, [data, leadTrack, isLoading]);
  const leadTrackLine = leadTrack
    ? formatTrackLine(leadTrack.trackName, leadTrack.artists)
    : trackLine;
  const leadTrackAlbum = leadTrack?.albumName ?? null;
  const leadTrackArtwork = leadTrack?.albumImageUrl ?? null;

  const statusLine = useMemo(() => {
    const retryDelay = formatRetryDelay(delayMs);

    if (error) {
      if (data) {
        return `Showing last known data (checked ${formatCheckedAt(
          data.fetchedAt
        )}). Retrying in ${retryDelay}.`;
      }

      return `Could not load Spotify data yet. Retrying in ${retryDelay}.`;
    }

    if (!data) {
      return "Fetching Spotify data...";
    }

    const checkedAt = formatCheckedAt(data.fetchedAt);
    const playState = data.isPlaying ? "Playback active." : "Playback idle.";
    return `${playState} Last checked ${checkedAt}.`;
  }, [delayMs, data, error]);

  const listeningLine = useMemo(() => {
    if (!data) {
      return "Loading listening history…";
    }

    const lastPlayedAt = formatPlayedAt(data.last24Hours.mostRecentPlayedAt);
    const approximateTag = data.last24Hours.isApproximate ? " (approx)" : "";
    const lastPlayedSegment = lastPlayedAt ? ` Last play at ${lastPlayedAt}.` : "";

    return `Last 24 hours · ${formatListeningStats(data.last24Hours)}${approximateTag}.${lastPlayedSegment}`;
  }, [data]);

  const shouldScrollTrackLine = trackLine.length > 38;

  return (
    <section className="activity-item" aria-live="polite">
      <details className="activity-panel" onToggle={(event) => setDetailsOpen(event.currentTarget.open)}>
        <summary className="activity-summary activity-summary-spotify">
          <span className="activity-summary-label-row">
            <SpotifyGlyph />
            <span className="activity-summary-label">Spotify</span>
          </span>
          <span
            className={`activity-summary-value ${
              shouldScrollTrackLine ? "activity-summary-value-marquee" : ""
            }`}
          >
            {shouldScrollTrackLine ? (
              <span className="activity-marquee-track">
                <span>{trackLine}</span>
                <span aria-hidden>{trackLine}</span>
              </span>
            ) : (
              trackLine
            )}
          </span>
          <span className="activity-summary-caret" aria-hidden="true" />
        </summary>

        <div className="activity-details">
          <div className="spotify-tracker card">
            <div className="spotify-head">
              <div className="spotify-label-row">
                <SpotifyGlyph />
                <p className="spotify-label">Spotify live</p>
              </div>
              {data?.nowPlaying?.trackUrl ? (
                <a href={data.nowPlaying.trackUrl} target="_blank" rel="noreferrer">
                  Open track ↗
                </a>
              ) : leadTrack?.trackUrl ? (
                <a href={leadTrack.trackUrl} target="_blank" rel="noreferrer">
                  Open last track ↗
                </a>
              ) : data?.recentPlaylist?.url ? (
                <a href={data.recentPlaylist.url} target="_blank" rel="noreferrer">
                  Open playlist ↗
                </a>
              ) : null}
            </div>

            <div className="spotify-track-row">
              {detailsOpen && leadTrackArtwork ? (
                <img
                  className="spotify-artwork"
                  src={leadTrackArtwork}
                  alt={`Album cover for ${leadTrackAlbum ?? leadTrackLine}`}
                  loading="lazy"
                  decoding="async"
                />
              ) : null}
              <div className="spotify-track-copy">
                <p className="spotify-track">{leadTrackLine}</p>
                {leadTrackAlbum ? (
                  <p className="spotify-meta">Album: {leadTrackAlbum}</p>
                ) : null}
              </div>
            </div>

            <p className="spotify-meta">{listeningLine}</p>

            {data?.recentPlaylist ? (
              <p className="spotify-meta">
                Recent playlist:{" "}
                {data.recentPlaylist.url ? (
                  <a href={data.recentPlaylist.url} target="_blank" rel="noreferrer">
                    {data.recentPlaylist.name}
                  </a>
                ) : (
                  data.recentPlaylist.name
                )}
                {data.recentPlaylist.ownerName
                  ? ` by ${data.recentPlaylist.ownerName}`
                  : ""}
                .
              </p>
            ) : null}

            {data?.recentTracks.length ? (
              <details className="spotify-history-panel" onToggle={(event) => setHistoryOpen(event.currentTarget.open)}>
                <summary className="spotify-history-summary">
                  <p className="spotify-history-title">Last 10 listened</p>
                  <span className="spotify-history-caret" aria-hidden="true" />
                </summary>
                <ul className="spotify-history-list">
                  {data.recentTracks.map((track, index) => (
                    <li
                      key={`${track.trackUrl ?? track.trackName}-${index}`}
                      className="spotify-history-item"
                    >
                      {detailsOpen && historyOpen && track.albumImageUrl ? (
                        <img
                          className="spotify-history-artwork"
                          src={track.albumImageUrl}
                          alt={`Album cover for ${track.albumName ?? track.trackName}`}
                          loading="lazy"
                          decoding="async"
                        />
                      ) : (
                        <span
                          className="spotify-history-artwork spotify-history-artwork-placeholder"
                          aria-hidden="true"
                        />
                      )}
                      <div className="spotify-history-copy">
                        <p className="spotify-history-track">
                          {track.trackUrl ? (
                            <a href={track.trackUrl} target="_blank" rel="noreferrer">
                              {track.trackName}
                            </a>
                          ) : (
                            track.trackName
                          )}
                        </p>
                        <p className="spotify-meta">
                          {track.artists.length > 0
                            ? track.artists.join(", ")
                            : "Unknown artist"}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}

            {data?.topArtistsThisWeek.length ? (
              <details className="spotify-history-panel" onToggle={(event) => setArtistsOpen(event.currentTarget.open)}>
                <summary className="spotify-history-summary">
                  <p className="spotify-history-title">Top 5 artists this week</p>
                  <span className="spotify-history-caret" aria-hidden="true" />
                </summary>
                <ol className="spotify-history-list">
                  {data.topArtistsThisWeek.map((artist, index) => (
                    <li
                      key={`${artist.artistUrl ?? artist.name}-${index}`}
                      className="spotify-history-item"
                    >
                      {detailsOpen && artistsOpen && artist.imageUrl ? (
                        <img
                          className="spotify-history-artwork"
                          src={artist.imageUrl}
                          alt={`Artist photo for ${artist.name}`}
                          loading="lazy"
                          decoding="async"
                        />
                      ) : (
                        <span
                          className="spotify-history-artwork spotify-history-artwork-placeholder"
                          aria-hidden="true"
                        />
                      )}
                      <div className="spotify-history-copy">
                        <p className="spotify-history-track">
                          {artist.artistUrl ? (
                            <a href={artist.artistUrl} target="_blank" rel="noreferrer">
                              {artist.name}
                            </a>
                          ) : (
                            artist.name
                          )}
                        </p>
                        <p className="spotify-meta">
                          #{index + 1} • {artist.playCount} plays
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </details>
            ) : null}

            <p className="spotify-meta">{statusLine}</p>
          </div>
        </div>
      </details>
    </section>
  );
}
