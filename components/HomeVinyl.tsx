"use client";

import { useState } from "react";
import "./home-vinyl.css";

/** Place inside .landing-illustration so coordinates follow the responsive still. */
export default function HomeVinyl({ playing, artworkUrl }: { playing: boolean; artworkUrl: string | null }) {
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const art = playing ? artworkUrl : null;
  const showArt = Boolean(art && loadedUrl === art);

  return (
    <span className={`home-vinyl${playing ? " home-vinyl-playing" : ""}${showArt ? " home-vinyl-has-art" : ""}`} aria-hidden="true">
      {art ? (
        <img
          key={art}
          className="home-vinyl-cover"
          src={`/api/image-proxy?u=${encodeURIComponent(art)}`}
          alt=""
          onLoad={() => setLoadedUrl(art)}
          onError={() => setLoadedUrl(null)}
        />
      ) : null}
      {showArt ? <span className="home-vinyl-light" /> : null}
    </span>
  );
}
