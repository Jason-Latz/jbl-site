import assert from "node:assert/strict";
import test from "node:test";
import { listeningWindows } from "./spotifyStats.ts";

test("rolling listening crosses midnight and excludes old, future and white-noise plays", () => {
  const now = Date.parse("2026-11-30T06:15:00Z");
  const song = { artists: ["A", "B"], trackName: "Song", durationMs: 180_000 };
  const at = (hours: number) => new Date(now - hours * 3_600_000).toISOString();
  const rows = [
    { ...song, playedAt: at(23.99) }, { ...song, playedAt: at(24) },
    { ...song, playedAt: at(3) }, { ...song, playedAt: at(-1) },
    { ...song, playedAt: at(1), albumName: "White Noise" }
  ];
  const chicago = listeningWindows(rows, now, "America/Chicago");
  assert.deepEqual(chicago.last24Hours, {
    playCount: 2, minutesListened: 6, uniqueArtists: 2,
    mostRecentPlayedAt: at(3), isApproximate: true
  });
  assert.equal(chicago.today.playCount, 0);
  assert.deepEqual(listeningWindows(rows, now, "America/Phoenix").last24Hours, chicago.last24Hours);
});
