"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { buildTravelRenderUrlForDisplayWidth, estimateTravelPrefetchDisplayWidth } from "@/lib/travel-image";

type Network = { saveData?: boolean; effectiveType?: string };

// Warm only after a visitor deliberately hovers or focuses a gallery link.
// A module flag covers client navigations without depending on session storage.
let warmed = false;

export default function TravelBackgroundWarmup() {
  const pathname = usePathname();

  useEffect(() => {
    if (warmed || !["/books", "/experience"].includes(pathname)) return;
    const connection = (navigator as Navigator & { connection?: Network }).connection;
    if (connection?.saveData || /2g|3g/.test(connection?.effectiveType ?? "")) return;

    const controller = new AbortController();
    let timer: number | undefined;
    let running = false;
    function isGalleryLink(target: EventTarget | null) {
      return target instanceof Element && Boolean(target.closest('a[href="/photography"]'));
    }
    async function warm() {
      if (warmed || running) return;
      running = true;
      try {
        const response = await fetch("/api/travel/prefetch", { signal: controller.signal });
        if (!response.ok) return;
        const { photos } = await response.json() as { photos: { url: string }[] };
        const width = estimateTravelPrefetchDisplayWidth(window.innerWidth);
        await Promise.all(photos.slice(0, 2).map(({ url }) =>
          fetch(buildTravelRenderUrlForDisplayWidth(url, width), { signal: controller.signal })
            .then(async image => {
              if (!image.ok) throw new Error("Gallery preview unavailable");
              await image.blob();
            })
        ));
        warmed = true;
      } catch {
        // An interrupted preview can retry on the next visit.
      } finally {
        running = false;
      }
    }
    function schedule(event: Event) {
      if (!isGalleryLink(event.target)) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(warm, 250);
    }
    function cancel(event: Event) {
      if (isGalleryLink(event.target)) window.clearTimeout(timer);
    }
    document.addEventListener("pointerover", schedule);
    document.addEventListener("focusin", schedule);
    document.addEventListener("pointerout", cancel);
    document.addEventListener("focusout", cancel);
    return () => {
      document.removeEventListener("pointerover", schedule);
      document.removeEventListener("focusin", schedule);
      document.removeEventListener("pointerout", cancel);
      document.removeEventListener("focusout", cancel);
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [pathname]);

  return null;
}
