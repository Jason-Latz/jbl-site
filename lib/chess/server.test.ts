import { test } from "node:test";
import assert from "node:assert/strict";
import { STARTING_FEN, applyMoveToRow, toPublicGame, type GameRow } from "./server.ts";

test("the opening position counts toward repetition across separate requests", () => {
  let game: GameRow = {
    id: "test", status: "active", fen: STARTING_FEN, moves: [], world_color: "w",
    ply: 0, result: null, last_move_at: null, created_at: "", updated_at: ""
  };
  for (const uci of ["g1f3", "g8f6", "f3g1", "f6g8", "g1f3", "g8f6", "f3g1", "f6g8"]) {
    assert.equal(game.status, "active");
    const result = applyMoveToRow(game, { from: uci.slice(0, 2), to: uci.slice(2) }, game.ply % 2 ? "jason" : "world", "private");
    assert.ok(result.ok);
    game = { ...game, ...result.patch };
  }
  assert.equal(game.result, "draw");
  const first = toPublicGame(game).moves[0];
  assert.equal(first.from, "g1");
  assert.equal(first.to, "f3");
  assert.equal(first.fen, game.moves[0].fen);
  assert.ok(!("ip_hash" in first));
});
