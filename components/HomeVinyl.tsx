"use client";

import "./home-vinyl.css";

/** Place inside .landing-illustration so coordinates follow the responsive still. */
export default function HomeVinyl({ playing }: { playing: boolean }) {
  return <span className={`home-vinyl${playing ? " home-vinyl-playing" : ""}`} aria-hidden="true" />;
}
