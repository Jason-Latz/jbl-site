export type ListeningStats = {
  playCount: number;
  uniqueArtists: number;
  minutesListened: number;
  mostRecentPlayedAt: string | null;
  isApproximate: boolean;
};

// White-noise / sleep-sound listening pollutes the music stats. Match the
// phrase "white noise" (optional space) anywhere in the track, album, or any
// artist name, case-insensitively. One exported predicate so every read
// surface agrees; named regex so it is a one-line edit to extend later.
const WHITE_NOISE_PATTERN = /white\s*noise/i;

export function isWhiteNoiseListening(input: {
  trackName?: string | null;
  artists?: string[] | null;
  albumName?: string | null;
}): boolean {
  if (input.trackName && WHITE_NOISE_PATTERN.test(input.trackName)) return true;
  if (input.albumName && WHITE_NOISE_PATTERN.test(input.albumName)) return true;
  for (const artist of input.artists ?? []) {
    if (artist && WHITE_NOISE_PATTERN.test(artist)) return true;
  }
  return false;
}

type CompletedPlay = {
  playedAt?: string;
  trackName?: string | null;
  albumName?: string | null;
  artists: string[];
  durationMs?: number | null;
};

function summarize(plays: CompletedPlay[]): ListeningStats {
  const artists = new Set<string>();
  let durationMs = 0;
  let latest: string | null = null;

  for (const play of plays) {
    for (const artist of play.artists) artists.add(artist);
    durationMs += play.durationMs ?? 0;
    if (play.playedAt && (!latest || Date.parse(play.playedAt) > Date.parse(latest))) {
      latest = play.playedAt;
    }
  }

  return {
    playCount: plays.length,
    minutesListened: Number((durationMs / 60_000).toFixed(1)),
    uniqueArtists: artists.size,
    mostRecentPlayedAt: latest,
    isApproximate: true
  };
}

export function listeningWindows(plays: CompletedPlay[], now: number, timezone: string) {
  const since = now - 24 * 60 * 60 * 1000;
  const calendar = new Intl.DateTimeFormat("en-CA", { timeZone: timezone });
  const date = calendar.format(now);
  const rolling: CompletedPlay[] = [];
  const today: CompletedPlay[] = [];

  for (const play of plays) {
    const at = Date.parse(play.playedAt ?? "");
    if (!Number.isFinite(at) || at > now || isWhiteNoiseListening(play)) continue;
    if (at > since) rolling.push(play);
    if (calendar.format(at) === date) today.push(play);
  }

  // Older clients still use the calendar-day field.
  return { last24Hours: summarize(rolling), today: { ...summarize(today), timezone } };
}

export function formatListeningStats(stats: ListeningStats) {
  return `${stats.playCount} ${stats.playCount === 1 ? "play" : "plays"} · ${stats.minutesListened} min · ${stats.uniqueArtists} ${stats.uniqueArtists === 1 ? "artist" : "artists"}`;
}
