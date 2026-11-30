"use client";

// A clickable 2D chessboard in the desk's palette — cream and wood squares,
// coral for the last move and selection. Pieces are a custom inline-SVG set
// (drawn for this site; no unicode glyphs, which render differently on every
// platform). chess.js runs client-side purely for legal-move hints and the
// promotion check — the server remains the referee.

import { useEffect, useMemo, useState } from "react";
import {
  Chess,
  type Color,
  type Move,
  type PieceSymbol,
  type Square
} from "chess.js";

import { PieceGlyph } from "./PieceGlyph";

export type ChessBoard2DProps = {
  fen: string;
  orientation: "white" | "black";
  /** Which color the viewer may pick up — null renders a look-only board. */
  selectable: Color | null;
  lastMove?: { from: string; to: string } | null;
  onMove?: (from: string, to: string, promotion?: string) => void;
  disabled?: boolean;
};

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;

const PIECE_NAMES: Record<PieceSymbol, string> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king"
};

const COLOR_NAMES: Record<Color, string> = {
  w: "white",
  b: "black"
};

const PROMOTION_CHOICES: PieceSymbol[] = ["q", "r", "b", "n"];

function squaresFor(orientation: "white" | "black"): Square[] {
  const files = orientation === "white" ? [...FILES] : [...FILES].reverse();
  const ranks =
    orientation === "white"
      ? ["8", "7", "6", "5", "4", "3", "2", "1"]
      : ["1", "2", "3", "4", "5", "6", "7", "8"];

  const out: Square[] = [];
  for (const rank of ranks) {
    for (const file of files) {
      out.push(`${file}${rank}` as Square);
    }
  }
  return out;
}

function isLightSquare(square: Square): boolean {
  const fileIndex = FILES.indexOf(square[0] as (typeof FILES)[number]);
  const rankIndex = Number(square[1]) - 1;
  return (fileIndex + rankIndex) % 2 === 1;
}

export default function ChessBoard2D({
  fen,
  orientation,
  selectable,
  lastMove = null,
  onMove,
  disabled = false
}: ChessBoard2DProps) {
  const [selected, setSelected] = useState<Square | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: Square;
    to: Square;
  } | null>(null);

  const position = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return null;
    }
  }, [fen]);

  // A new position means the board moved on — drop any half-made gesture.
  useEffect(() => {
    setSelected(null);
    setPendingPromotion(null);
  }, [fen]);

  const interactive =
    !disabled &&
    !!onMove &&
    !!position &&
    selectable !== null &&
    position.turn() === selectable;

  const legalMoves: Move[] = useMemo(() => {
    if (!interactive || !position || !selected) {
      return [];
    }
    return position.moves({ square: selected, verbose: true });
  }, [interactive, position, selected]);

  const targetSquares = useMemo(
    () => new Set(legalMoves.map((move) => move.to)),
    [legalMoves]
  );

  const captureSquares = useMemo(
    () =>
      new Set(
        legalMoves
          .filter((move) => move.isCapture() || move.isEnPassant())
          .map((move) => move.to)
      ),
    [legalMoves]
  );

  // Soft warning glow under the king that's in check.
  const checkedKingSquare = useMemo(() => {
    if (!position || !position.inCheck()) {
      return null;
    }
    const sideToMove = position.turn();
    for (const row of position.board()) {
      for (const cell of row) {
        if (cell && cell.type === "k" && cell.color === sideToMove) {
          return cell.square;
        }
      }
    }
    return null;
  }, [position]);

  const displaySquares = useMemo(() => squaresFor(orientation), [orientation]);

  function handleSquareClick(square: Square) {
    if (!interactive || !position) {
      return;
    }

    if (pendingPromotion) {
      setPendingPromotion(null);
      return;
    }

    if (selected) {
      if (square === selected) {
        setSelected(null);
        return;
      }

      const movesToSquare = legalMoves.filter((move) => move.to === square);
      if (movesToSquare.length > 0) {
        if (movesToSquare.some((move) => move.promotion)) {
          setPendingPromotion({ from: selected, to: square });
        } else {
          onMove?.(selected, square);
          setSelected(null);
        }
        return;
      }
    }

    const piece = position.get(square);
    if (piece && piece.color === selectable) {
      setSelected(square);
      return;
    }

    setSelected(null);
  }

  function confirmPromotion(piece: PieceSymbol) {
    if (!pendingPromotion) {
      return;
    }
    onMove?.(pendingPromotion.from, pendingPromotion.to, piece);
    setPendingPromotion(null);
    setSelected(null);
  }

  return (
    <div className="desk-chess-board-frame">
      <div
        className="desk-chess-board"
        role="grid"
        aria-label={`Chessboard from ${orientation}'s side`}
      >
        {displaySquares.map((square, index) => {
          const piece = position?.get(square) ?? undefined;
          const light = isLightSquare(square);
          const isLast =
            !!lastMove && (square === lastMove.from || square === lastMove.to);
          const isSelected = square === selected;
          const isTarget = targetSquares.has(square);
          const isCapture = captureSquares.has(square);
          const inCheck = square === checkedKingSquare;
          const col = index % 8;
          const row = Math.floor(index / 8);

          const classNames = [
            "desk-chess-square",
            light ? "desk-chess-square--light" : "desk-chess-square--dark"
          ];
          if (isLast) classNames.push("desk-chess-square--last");
          if (isSelected) classNames.push("desk-chess-square--selected");
          if (inCheck) classNames.push("desk-chess-square--check");
          if (
            interactive &&
            (isTarget || (piece && piece.color === selectable))
          ) {
            classNames.push("desk-chess-square--actionable");
          }

          const label = piece
            ? `${square}, ${COLOR_NAMES[piece.color]} ${PIECE_NAMES[piece.type]}`
            : `${square}, empty`;

          return (
            <button
              key={square}
              type="button"
              className={classNames.join(" ")}
              onClick={() => handleSquareClick(square)}
              disabled={!interactive}
              aria-label={isTarget ? `${label}, legal move` : label}
              aria-pressed={isSelected}
            >
              {piece ? (
                <span className="desk-chess-piece" aria-hidden="true">
                  <PieceGlyph type={piece.type} color={piece.color} />
                </span>
              ) : null}
              {isTarget ? (
                <span
                  className={
                    isCapture
                      ? "desk-chess-dot desk-chess-dot--capture"
                      : "desk-chess-dot"
                  }
                  aria-hidden="true"
                />
              ) : null}
              {col === 0 ? (
                <span
                  className="desk-chess-coord desk-chess-coord--rank"
                  aria-hidden="true"
                >
                  {square[1]}
                </span>
              ) : null}
              {row === 7 ? (
                <span
                  className="desk-chess-coord desk-chess-coord--file"
                  aria-hidden="true"
                >
                  {square[0]}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {pendingPromotion && selectable ? (
        <div
          className="desk-chess-promo"
          role="dialog"
          aria-label="Choose a piece to promote to"
        >
          <p className="desk-chess-promo-label">Promote to</p>
          <div className="desk-chess-promo-options">
            {PROMOTION_CHOICES.map((choice) => (
              <button
                key={choice}
                type="button"
                className="desk-chess-promo-button"
                onClick={() => confirmPromotion(choice)}
                aria-label={`Promote to ${PIECE_NAMES[choice]}`}
              >
                <PieceGlyph type={choice} color={selectable} />
              </button>
            ))}
          </div>
          <button
            type="button"
            className="desk-chess-promo-cancel"
            onClick={() => setPendingPromotion(null)}
          >
            never mind
          </button>
        </div>
      ) : null}
    </div>
  );
}
