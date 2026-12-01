"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import hotspots from "@/app/desk-hotspots.json";
import { useChessGame } from "@/lib/useChessGame";
import { parseFenPlacement, type PieceKind } from "@/lib/chess/placement";
import { PieceGlyph } from "./desk/panels/PieceGlyph";
import HomeVinyl from "./HomeVinyl";
import { useHomeListening } from "./HomeListening";
import ThemeToggle from "./ThemeToggle";

const PanelBody = dynamic(() => import("./HomeDeskPanel"), {
  loading: () => <p role="status">Opening…</p>
});

const pieceSymbols = { pawn: "p", rook: "r", knight: "n", bishop: "b", queen: "q", king: "k" } as const satisfies Record<PieceKind, string>;

const photos = {
  chicago: { label: "Chicagohenge", file: "1772606246175-3-7a726b34-f582-4df1-93d4-7ecc21fb8631-img-3242.jpeg" },
  phoenix: { label: "Phoenix sunset", file: "1772606246175-5-faaac8c6-47ea-4334-9553-ee841e74112c-img-3676.jpeg" },
  switzerland: { label: "Swiss Alps", file: "1772606060693-11-b56f0a22-4a6f-4611-9011-746f7008c420-img-0208.jpeg" }
};

const panelTitles = { records: "On the platter", chess: "The world vs. Jason" };
type Photo = keyof typeof photos;
type Panel = keyof typeof panelTitles | Photo;
type Spot = Exclude<keyof typeof hotspots.desktop, "sheet">;

function spotStyle(spot: Spot, darkSpot: Spot = spot): CSSProperties {
  const fields: Record<string, string> = {};
  for (const framing of ["desktop", "tablet", "mobile"] as const) {
    for (const [variant, key] of [["", spot], ["-dark", darkSpot]] as const) {
      if (variant && key === spot) continue;
      const [left, top, width, height] = hotspots[framing][key];
      const prefix = `--${framing}${variant}`;
      fields[prefix + "-x"] = `${left + width / 2}%`;
      fields[prefix + "-y"] = `${top + height / 2}%`;
      fields[prefix + "-w"] = `${width}%`;
      fields[prefix + "-h"] = `${height}%`;
    }
  }
  return fields as CSSProperties;
}

function squareStyle(square: string): CSSProperties {
  return { gridColumn: square.charCodeAt(0) - 96, gridRow: 9 - Number(square[1]) };
}

function photoUrl(photo: Photo) {
  const host = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return host ? new URL(`/storage/v1/object/public/photos/${photos[photo].file}`, host).href : null;
}

export default function HomeDeskControls() {
  const listening = useHomeListening();
  const playing = Boolean(listening.confirmed && !listening.hasError && listening.data?.isPlaying && listening.data.nowPlaying);
  const chess = useChessGame();
  const game = chess.game;
  const [active, setActive] = useState<Panel | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const title = active && (active in photos ? photos[active as Photo].label : panelTitles[active as keyof typeof panelTitles]);

  useEffect(() => {
    if (active && !dialog.current?.open) dialog.current?.showModal();
  }, [active]);

  function open(event: MouseEvent<HTMLElement>, panel: Panel) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    trigger.current = event.currentTarget;
    setActive(panel);
  }

  function renderHotspot(spot: Panel, label: string, href?: string) {
    const Control = href ? "a" : "button";
    return (
      <Control key={spot} aria-label={label} type={href ? undefined : "button"} className={`landing-hit landing-object landing-${spot}`}
        style={spotStyle(spot, spot === "records" ? "recordsDark" : spot)} href={href}
        onClick={(event) => open(event, spot)} aria-haspopup="dialog">
        <span className={spot === "chess" ? "sr-only" : "landing-hit-label"}>{label}</span>
        {spot === "chess" && <span className="landing-move">
          {game?.lastMove ? `${game.lastMove.from} → ${game.lastMove.to}` :
            game ? "Opening position" : chess.error ? "Board unavailable" : "Chessboard"}
        </span>}
      </Control>
    );
  }

  return (
    <>
      <Link href="/books" prefetch={false} className="landing-hit landing-object" style={spotStyle("books")}>
        <span className="landing-hit-label">Book list</span>
      </Link>
      {game && (
        <span className="landing-hit landing-chess-position" aria-hidden="true" style={spotStyle("chessGrid")}>
          {[game.lastMove?.from, game.lastMove?.to].map(square => square && (
            <span key={square} className="landing-chess-highlight" style={squareStyle(square)} />
          ))}
          {parseFenPlacement(game.fen)?.map(piece => (
            <span key={piece.square} data-square={piece.square} className="landing-chess-piece" style={squareStyle(piece.square)}>
              <PieceGlyph color={piece.color === "white" ? "w" : "b"} type={pieceSymbols[piece.kind]} />
            </span>
          ))}
        </span>
      )}
      <ThemeToggle className="landing-hit landing-object landing-lamp" style={spotStyle("lamp", "lampDark")} />
      <HomeVinyl playing={playing} artworkUrl={playing ? listening.data?.nowPlaying?.albumImageUrl ?? null : null} />
      {renderHotspot("records", "Record player")}
      {renderHotspot("chess", "Chessboard")}
      {(Object.keys(photos) as Photo[]).map((photo) => renderHotspot(photo, photos[photo].label, photoUrl(photo) ?? "/photography"))}
      <dialog
        ref={dialog}
        className="landing-dialog"
        aria-labelledby="landing-panel-title"
        onClose={() => { setActive(null); trigger.current?.focus(); }}
        onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
      >
        {active ? (
          <div className="landing-panel">
            <header className="desk-panel-head">
              <h2 id="landing-panel-title">{title}</h2>
              <button className="desk-panel-close" type="button" onClick={() => dialog.current?.close()} aria-label="Close panel">×</button>
            </header>
            <div className="desk-panel-body">
              <PanelBody chess={chess} panel={active} image={active in photos ? photoUrl(active as Photo) : null} title={title || ""} />
            </div>
          </div>
        ) : null}
      </dialog>
    </>
  );
}
