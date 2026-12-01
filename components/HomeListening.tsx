"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useSpotifyLive, type UseSpotifyLiveResult } from "@/lib/useSpotifyLive";

const Listening = createContext<UseSpotifyLiveResult | null>(null);

export function HomeListening({ children }: { children: ReactNode }) {
  const listening = useSpotifyLive({ showLastChecked: true });
  return <Listening.Provider value={listening}>{children}</Listening.Provider>;
}

export function useHomeListening() {
  const value = useContext(Listening);
  if (!value) throw new Error("Homepage listening controls require HomeListening");
  return value;
}
