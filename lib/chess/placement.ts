export type PieceKind =
  | "pawn"
  | "rook"
  | "knight"
  | "bishop"
  | "queen"
  | "king";

export type Piece = {
  kind: PieceKind;
  color: "white" | "black";
  square: string; // "a1".."h8"
};

const FILES = "abcdefgh";
const FEN_KINDS: Record<string, PieceKind> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king"
};

// Hand-rolled FEN placement parser so chess.js never rides along in the 3D
// bundle. Accepts a full FEN or just the placement field; returns null on
// anything malformed so callers can fall back to START_POSITION.
export function parseFenPlacement(fen: string): Piece[] | null {
  const placement = fen.trim().split(/\s+/)[0];
  if (!placement) return null;
  const ranks = placement.split("/");
  if (ranks.length !== 8) return null;
  const pieces: Piece[] = [];
  for (let r = 0; r < 8; r++) {
    const rank = 8 - r;
    const row = ranks[r];
    let file = 0;
    for (let c = 0; c < row.length; c++) {
      const ch = row.charAt(c);
      if (ch >= "1" && ch <= "8") {
        file += ch.charCodeAt(0) - 48;
      } else {
        const kind = FEN_KINDS[ch.toLowerCase()];
        if (!kind || file > 7) return null;
        pieces.push({
          kind,
          color: ch === ch.toUpperCase() ? "white" : "black",
          square: `${FILES.charAt(file)}${rank}`
        });
        file += 1;
      }
    }
    if (file !== 8) return null;
  }
  return pieces;
}

