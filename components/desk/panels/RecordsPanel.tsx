"use client";

// Listening panel for the desk's turntable focus. Renders the live Spotify
// state passed down from the scene (the scene owns polling via useSpotifyLive)
// plus a one-shot fetch of the heavy-rotation album wall.

import { useEffect, useRef, useState, type CSSProperties } from "react";
import "./records.css";
import { formatListeningStats } from "@/lib/spotifyStats";
import type { SpotifyLiveResponse } from "@/lib/useSpotifyLive";
import type { LeadTrackLike } from "@/lib/spotifyLeadTrack";
import type { NeedlePhase } from "@/components/desk/NowPlayingHUD";

export type RecordsPanelProps = {
  spotify: SpotifyLiveResponse | null;
  phase: NeedlePhase;
  canPlay: boolean;
  track: LeadTrackLike | null;
  previewStatus: string | null;
  onRetryPreview?: () => void;
  onSelectTrack: (track: LeadTrackLike) => void;
  onToggleNeedle: () => void;
};

type HeavyRotationAlbum = {
  albumName: string;
  artistName: string;
  imageUrl: string;
  playCount: number;
};

type AlbumsState =
  | { status: "loading" }
  | { status: "ready"; albums: HeavyRotationAlbum[] }
  | { status: "unavailable" };

// Mirrors NowPlayingHUD so the panel and the HUD never disagree mid-flight.
const NEEDLE_LABELS: Record<NeedlePhase, string> = {
  idle: "Drop the needle",
  dropping: "Lowering…",
  playing: "Lift the needle",
  stopping: "Lifting…"
};

const LIVE_DOT_STYLE: CSSProperties = {
  display: "inline-block",
  width: 7,
  height: 7,
  borderRadius: 999,
  background: "#4ade80",
  boxShadow: "0 0 6px rgba(74, 222, 128, 0.65)",
  marginRight: 6,
  verticalAlign: "1px"
};

function proxiedImageUrl(url: string): string {
  return `/api/image-proxy?u=${encodeURIComponent(url)}`;
}

// Spotify URLs carry stable track IDs. Only fall back to metadata when neither
// side supplies one; a selected history recording must not masquerade as live.
function sameTrack(a: LeadTrackLike | null | undefined, b: LeadTrackLike | null | undefined): boolean {
  if (!a || !b) return false;
  const id = (url: string | null) => url?.match(/\/track\/([A-Za-z0-9]+)/)?.[1] ?? null;
  const aId = id(a.trackUrl);
  const bId = id(b.trackUrl);
  if (aId || bId) return Boolean(aId && bId && aId === bId);
  return a.trackName === b.trackName && a.artists.join("\u001f") === b.artists.join("\u001f") && a.albumName === b.albumName;
}

function formatPlays(count: number): string {
  return count === 1 ? "1 play" : `${count} plays`;
}

function parseAlbumsPayload(payload: unknown): HeavyRotationAlbum[] {
  if (typeof payload !== "object" || payload === null) {
    return [];
  }

  const candidate = (payload as { albums?: unknown }).albums;
  if (!Array.isArray(candidate)) {
    return [];
  }

  return candidate.filter((entry): entry is HeavyRotationAlbum => {
    if (typeof entry !== "object" || entry === null) {
      return false;
    }

    const album = entry as HeavyRotationAlbum;
    return (
      typeof album.albumName === "string" &&
      typeof album.artistName === "string" &&
      typeof album.imageUrl === "string" &&
      typeof album.playCount === "number"
    );
  });
}

export default function RecordsPanel({
  spotify,
  phase,
  canPlay,
  track: lead,
  previewStatus,
  onRetryPreview,
  onSelectTrack,
  onToggleNeedle
}: RecordsPanelProps) {
  const [albumsState, setAlbumsState] = useState<AlbumsState>({
    status: "loading"
  });
  const player = useRef<HTMLElement>(null);

  useEffect(() => {
    const controller = new AbortController();

    const loadAlbums = async () => {
      try {
        const response = await fetch("/api/spotify/albums", {
          signal: controller.signal
        });
        if (!response.ok) {
          throw new Error(`Albums endpoint returned status ${response.status}.`);
        }

        const payload = (await response.json()) as unknown;
        const albums = parseAlbumsPayload(payload);

        setAlbumsState(
          albums.length > 0
            ? { status: "ready", albums }
            : { status: "unavailable" }
        );
      } catch {
        if (!controller.signal.aborted) {
          setAlbumsState({ status: "unavailable" });
        }
      }
    };

    void loadAlbums();
    return () => controller.abort();
  }, []);

  const currentTrack = sameTrack(lead, spotify?.nowPlaying);
  const isLive = Boolean(currentTrack && spotify?.isPlaying);
  const isLatest = sameTrack(lead, spotify?.recentTracks[0]);
  const spinning = isLive || phase === "playing";
  const isBusy = phase === "dropping" || phase === "stopping";
  const previewMissing = phase === "idle" && !canPlay;
  const recentTracks = spotify?.recentTracks.slice(0, 10) ?? [];
  const topArtists = spotify?.topArtistsThisWeek ?? [];

  return (
    <div>
      <section className="desk-panel-section" ref={player}>
        {!spotify && !lead ? (
          <p className="desk-panel-empty">
            Tuning in — live listening data is on its way.
          </p>
        ) : !lead ? (
          <p className="desk-panel-empty">
            The platter is quiet — nothing logged yet.
          </p>
        ) : (
          <>
            <div className="desk-panel-row">
              <div className={`record-disc${spinning ? " record-disc-playing" : ""}`} aria-hidden="true">
                <div className="record-disc-label">
                  {lead.albumImageUrl ? <img src={proxiedImageUrl(lead.albumImageUrl)} alt="" /> : null}
                </div>
              </div>
              <div className="desk-panel-row-main">
                <p className="desk-panel-row-title">
                  {lead.trackUrl ? (
                    <a href={lead.trackUrl} target="_blank" rel="noreferrer">
                      {lead.trackName}
                    </a>
                  ) : (
                    lead.trackName
                  )}
                </p>
                <p className="desk-panel-meta">{lead.artists.join(", ")}</p>
                <p className="desk-panel-meta">
                  {isLive ? (
                    <>
                      <span style={LIVE_DOT_STYLE} aria-hidden="true" />
                      listening now
                    </>
                  ) : (
                    currentTrack ? "paused on Spotify" : isLatest ? "last played" : "from listening history"
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              className="desk-panel-button"
              style={{ marginTop: 10 }}
              onClick={onToggleNeedle}
              disabled={isBusy || previewMissing}
              aria-pressed={phase === "playing"}
              title={
                previewMissing
                  ? "No preview available for this track"
                  : undefined
              }
            >
              {NEEDLE_LABELS[phase]}
            </button>
            {previewStatus ? <p className="desk-panel-meta" role="status">{previewStatus}</p> : null}
            {onRetryPreview ? (
              <button type="button" className="desk-panel-button" onClick={onRetryPreview}>Retry preview</button>
            ) : null}
          </>
        )}
        {spotify ? <p className="desk-panel-meta">Last 24 hours · {formatListeningStats(spotify.last24Hours)}</p> : null}
      </section>

      <section className="desk-panel-section">
        <h3 className="desk-panel-section-title">On heavy rotation</h3>
        {albumsState.status === "ready" ? (
          <div className="desk-panel-grid">
            {albumsState.albums.map((album) => (
              <img
                key={`${album.albumName}-${album.artistName}`}
                src={proxiedImageUrl(album.imageUrl)}
                alt={`${album.albumName} by ${album.artistName}`}
                title={`${album.albumName} — ${album.artistName} · ${formatPlays(album.playCount)}`}
                loading="lazy"
              />
            ))}
          </div>
        ) : (
          <p className="desk-panel-empty">
            Album history is still warming up.
          </p>
        )}
      </section>

      <section className="desk-panel-section">
        <h3 className="desk-panel-section-title">Last 10</h3>
        {recentTracks.length > 0 ? (
          <ul className="desk-panel-list">
            {recentTracks.map((track, index) => (
              <li
                className="desk-panel-row"
                key={`${track.trackName}-${index}`}
              >
                {track.albumImageUrl ? (
                  <img
                    className="desk-panel-thumb"
                    src={proxiedImageUrl(track.albumImageUrl)}
                    alt=""
                    loading="lazy"
                  />
                ) : (
                  <span className="desk-panel-thumb" aria-hidden="true" />
                )}
                <div className="desk-panel-row-main">
                  <p className="desk-panel-row-title">
                    {track.trackUrl ? (
                      <a href={track.trackUrl} target="_blank" rel="noreferrer">
                        {track.trackName}
                      </a>
                    ) : (
                      track.trackName
                    )}
                  </p>
                  <p className="desk-panel-meta">{track.artists.join(", ")}</p>
                </div>
                <button type="button" className="desk-panel-button" disabled={phase !== "idle"}
                  aria-label={`Cue ${track.trackName}`} onClick={() => {
                    onSelectTrack(track);
                    player.current?.scrollIntoView({ block: "nearest" });
                  }}>Cue</button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="desk-panel-empty">
            {spotify
              ? "No recent spins on record."
              : "Waiting on the listening log…"}
          </p>
        )}
      </section>

      <section className="desk-panel-section">
        <h3 className="desk-panel-section-title">This week&apos;s artists</h3>
        {topArtists.length > 0 ? (
          <ul className="desk-panel-list">
            {topArtists.map((artist) => (
              <li className="desk-panel-row" key={artist.name}>
                {artist.imageUrl ? (
                  <img
                    className="desk-panel-thumb"
                    src={proxiedImageUrl(artist.imageUrl)}
                    alt=""
                    loading="lazy"
                  />
                ) : (
                  <span className="desk-panel-thumb" aria-hidden="true" />
                )}
                <div className="desk-panel-row-main">
                  <p className="desk-panel-row-title">
                    {artist.artistUrl ? (
                      <a
                        href={artist.artistUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {artist.name}
                      </a>
                    ) : (
                      artist.name
                    )}
                  </p>
                  <p className="desk-panel-meta">
                    {formatPlays(artist.playCount)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="desk-panel-empty">
            {spotify
              ? "The week is young — no repeat artists yet."
              : "Waiting on the listening log…"}
          </p>
        )}
      </section>
    </div>
  );
}
