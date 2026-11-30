import type { ReactNode } from "react";
import type { Color, PieceSymbol } from "chess.js";

// Hand-drawn piece set, 45x45 units, shared rounded base, warm palette.
// White pieces are cream with a wood outline; black pieces are espresso
// with a near-black outline and faint gold detail lines so they stay
// legible on the dark squares.
const PIECE_PALETTES: Record<
  Color,
  { fill: string; stroke: string; detail: string }
> = {
  w: { fill: "#f6efdd", stroke: "#59402a", detail: "#59402a" },
  b: { fill: "#3b2516", stroke: "#20130a", detail: "#caa97d" }
};

function pieceShapes(type: PieceSymbol, color: Color): ReactNode {
  const { fill, stroke, detail } = PIECE_PALETTES[color];
  const body = {
    fill,
    stroke,
    strokeWidth: 1.4,
    strokeLinejoin: "round" as const,
    strokeLinecap: "round" as const
  };
  const line = {
    fill: "none",
    stroke: detail,
    strokeWidth: 1.2,
    strokeLinecap: "round" as const
  };

  switch (type) {
    case "p":
      return (
        <>
          <circle cx="22.5" cy="13.5" r="4.6" {...body} />
          <path
            d="M20 17.5 C18.5 21 17.3 24.5 16.9 29.5 L28.1 29.5 C27.7 24.5 26.5 21 25 17.5 Z"
            {...body}
          />
          <rect x="15.5" y="29.5" width="14" height="2.6" rx="1.3" {...body} />
          <rect x="14.5" y="32.6" width="16" height="4.2" rx="2.1" {...body} />
        </>
      );
    case "r":
      return (
        <>
          <path
            d="M14.5 9.5 H18 V12.5 H20.75 V9.5 H24.25 V12.5 H27 V9.5 H30.5 V16 H14.5 Z"
            {...body}
          />
          <path d="M17 16 L16.6 28.5 H28.4 L28 16 Z" {...body} />
          <rect x="15" y="28.5" width="15" height="2.8" rx="1.2" {...body} />
          <rect x="12.5" y="33.5" width="20" height="4.5" rx="2.25" {...body} />
        </>
      );
    case "n":
      return (
        <>
          <path
            d="M18.2 33.5 C17.9 29.8 17.8 27 19.2 24.2 C16.6 24 13.6 23 12.3 20.8 C11.4 19.2 11.5 17.4 12.5 16.2 C13.8 14.7 15.9 14.4 17.4 13.6 L19.6 8.9 C19.8 8.4 20.5 8.3 20.8 8.8 L22.3 11.6 L24.7 12.2 C29.3 13.5 31.4 18.1 31.1 23.4 L30.5 33.5 Z"
            {...body}
          />
          <circle cx="17.7" cy="17.4" r="0.95" fill={detail} stroke="none" />
          <circle cx="13.7" cy="19" r="0.7" fill={detail} stroke="none" />
          <path d="M12.6 20.9 l2.2 0.7" {...line} />
          <path d="M24.4 13.6 C27.5 15 29 18.2 28.9 22.2" {...line} />
          <rect x="12.5" y="33.5" width="20" height="4.5" rx="2.25" {...body} />
        </>
      );
    case "b":
      return (
        <>
          <circle cx="22.5" cy="8.3" r="2" {...body} />
          <path
            d="M22.5 11 C26.2 14.6 28.6 18.4 28.6 22.3 C28.6 26.3 26 29 22.5 29 C19 29 16.4 26.3 16.4 22.3 C16.4 18.4 18.8 14.6 22.5 11 Z"
            {...body}
          />
          <path d="M22.5 15.2 L25.7 20.8" {...line} />
          <rect x="17.4" y="29.3" width="10.2" height="2.4" rx="1.2" {...body} />
          <path d="M18.4 31.7 L16.2 33.5 H28.8 L26.6 31.7 Z" {...body} />
          <rect x="12.5" y="33.5" width="20" height="4.5" rx="2.25" {...body} />
        </>
      );
    case "q":
      return (
        <>
          <path
            d="M14.2 13.6 L17.1 20.4 L18.9 11.4 L21.4 19.4 L22.5 10.6 L23.6 19.4 L26.1 11.4 L27.9 20.4 L30.8 13.6 L29.4 26 L15.6 26 Z"
            {...body}
          />
          <circle cx="14.2" cy="12" r="1.3" {...body} />
          <circle cx="18.9" cy="9.9" r="1.3" {...body} />
          <circle cx="22.5" cy="9" r="1.3" {...body} />
          <circle cx="26.1" cy="9.9" r="1.3" {...body} />
          <circle cx="30.8" cy="12" r="1.3" {...body} />
          <rect x="15" y="26" width="15" height="2.4" rx="1.2" {...body} />
          <path
            d="M16.2 28.4 C15.8 30.4 15 31.8 14 33.5 H31 C30 31.8 29.2 30.4 28.8 28.4 Z"
            {...body}
          />
          <rect x="12.5" y="33.5" width="20" height="4.5" rx="2.25" {...body} />
        </>
      );
    case "k":
      return (
        <>
          <path
            d="M21.4 6.5 H23.6 V9.3 H26.3 V11.5 H23.6 V14.3 H21.4 V11.5 H18.7 V9.3 H21.4 Z"
            {...body}
          />
          <path
            d="M22.5 14.3 C27.2 14.3 30.2 17.4 30.2 21.2 C30.2 24 28.8 26 26.8 27.2 H18.2 C16.2 26 14.8 24 14.8 21.2 C14.8 17.4 17.8 14.3 22.5 14.3 Z"
            {...body}
          />
          <rect x="16.4" y="27.2" width="12.2" height="2.4" rx="1.2" {...body} />
          <path
            d="M17.6 29.6 C17.2 31.2 16.4 32.4 15.4 33.5 H29.6 C28.6 32.4 27.8 31.2 27.4 29.6 Z"
            {...body}
          />
          <rect x="12.5" y="33.5" width="20" height="4.5" rx="2.25" {...body} />
        </>
      );
  }
}

export function PieceGlyph({
  type,
  color
}: {
  type: PieceSymbol;
  color: Color;
}) {
  return (
    <svg
      viewBox="0 0 45 45"
      className="desk-chess-glyph"
      aria-hidden="true"
      focusable="false"
    >
      {pieceShapes(type, color)}
    </svg>
  );
}
