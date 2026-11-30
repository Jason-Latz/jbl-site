"use client";

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type SyntheticEvent
} from "react";
import type { PhotoCatalogItem } from "@/lib/photos";
import {
  buildTravelRenderUrlForDisplayWidth,
  getTravelAdaptiveBaseRowHeight
} from "@/lib/travel-image";

type PhotoMosaicProps = {
  photos: PhotoCatalogItem[];
};

type LayoutTile = {
  photo: PhotoCatalogItem;
  width: number;
  height: number;
};

type LayoutRow = {
  items: LayoutTile[];
  height: number;
};

type PendingLayoutItem = {
  photo: PhotoCatalogItem;
  ratio: number;
};

const INITIAL_BATCH_SIZE = 8;
const BATCH_SIZE = 8;
const PRIORITY_IMAGE_COUNT = 4;
const LOAD_MORE_ROOT_MARGIN = "1200px 0px";

const MIN_ZOOM_PERCENT = 25;
const MAX_ZOOM_PERCENT = 200;
const DEFAULT_ZOOM_PERCENT = 100;

const RATIO_FALLBACK = 4 / 3;
const TILE_GAP = 0;
const DEFAULT_ZOOM_DENSITY_MULTIPLIER = 2;

function clamp(value: number, min: number, max: number) {
  if (!Number.isFinite(value)) {
    return min;
  }

  return Math.min(max, Math.max(min, value));
}

function normalizeZoomPercent(value: number) {
  if (!Number.isFinite(value)) {
    return DEFAULT_ZOOM_PERCENT;
  }

  return clamp(Math.round(value), MIN_ZOOM_PERCENT, MAX_ZOOM_PERCENT);
}

function getBaseWidthForItem(
  item: PendingLayoutItem,
  targetRowHeight: number
) {
  return item.ratio * targetRowHeight;
}

function getJustifiedScaleFromBase(
  baseWidth: number,
  itemCount: number,
  containerWidth: number,
) {
  if (itemCount === 0) {
    return 1;
  }

  if (baseWidth <= 0) {
    return 1;
  }

  const gapWidth = TILE_GAP * Math.max(0, itemCount - 1);
  const availableWidth = Math.max(0, containerWidth - gapWidth);
  return availableWidth / baseWidth;
}

function buildJustifiedRows(
  photos: PhotoCatalogItem[],
  ratioByPath: Record<string, number>,
  containerWidth: number,
  targetRowHeight: number
) {
  const rows: LayoutRow[] = [];

  let pending: PendingLayoutItem[] = [];
  let pendingBaseWidth = 0;

  const pushRow = (
    items: PendingLayoutItem[],
    baseWidth: number,
    justify: boolean
  ) => {
    if (items.length === 0) {
      return;
    }

    const fit = getJustifiedScaleFromBase(baseWidth, items.length, containerWidth);
    const rowHeight = targetRowHeight * (justify ? fit : Math.min(1, fit));

    rows.push({
      height: rowHeight,
      items: items.map((item) => ({
        photo: item.photo,
        width: item.ratio * rowHeight,
        height: rowHeight
      }))
    });
  };

  photos.forEach((photo) => {
    const ratio =
      ratioByPath[photo.path] && Number.isFinite(ratioByPath[photo.path])
        ? ratioByPath[photo.path]
        : photo.aspectRatio ?? RATIO_FALLBACK;

    const pendingItem = { photo, ratio };
    const itemBaseWidth = getBaseWidthForItem(pendingItem, targetRowHeight);

    pending.push(pendingItem);
    pendingBaseWidth += itemBaseWidth;

    const projectedWidth =
      pendingBaseWidth +
      TILE_GAP * Math.max(0, pending.length - 1);

    if (projectedWidth >= containerWidth) {
      if (pending.length === 1) {
        pushRow(pending, pendingBaseWidth, true);
        pending = [];
        pendingBaseWidth = 0;
        return;
      }

      const withCurrent = pending;
      const withoutCurrent = pending.slice(0, -1);
      const overflowItem = pending[pending.length - 1];
      const withoutCurrentBaseWidth = pendingBaseWidth - itemBaseWidth;

      const withCurrentScale = getJustifiedScaleFromBase(
        pendingBaseWidth,
        withCurrent.length,
        containerWidth,
      );
      const withoutCurrentScale = getJustifiedScaleFromBase(
        withoutCurrentBaseWidth,
        withoutCurrent.length,
        containerWidth,
      );

      const withCurrentDelta = Math.abs(1 - withCurrentScale);
      const withoutCurrentDelta = Math.abs(1 - withoutCurrentScale);

      if (withoutCurrentDelta < withCurrentDelta) {
        pushRow(withoutCurrent, withoutCurrentBaseWidth, true);
        pending = [overflowItem];
        pendingBaseWidth = itemBaseWidth;
        return;
      }

      pushRow(withCurrent, pendingBaseWidth, true);
      pending = [];
      pendingBaseWidth = 0;
    }
  });

  // Last row should not be stretched edge-to-edge.
  pushRow(pending, pendingBaseWidth, false);

  return rows;
}

export default function PhotoMosaic({ photos }: PhotoMosaicProps) {
  const [activePhoto, setActivePhoto] = useState<PhotoCatalogItem | null>(null);
  const [visibleCount, setVisibleCount] = useState(() =>
    Math.min(INITIAL_BATCH_SIZE, photos.length)
  );
  const [zoomPercent, setZoomPercent] = useState(DEFAULT_ZOOM_PERCENT);
  const [containerWidth, setContainerWidth] = useState(0);
  const [ratioByPath, setRatioByPath] = useState<Record<string, number>>({});
  const [transformFallbackByPath, setTransformFallbackByPath] = useState<
    Record<string, true>
  >({});

  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const layoutRef = useRef<HTMLDivElement | null>(null);
  const modalRef = useRef<HTMLDialogElement | null>(null);
  const returnFocusRef = useRef<HTMLButtonElement | null>(null);

  const closePhoto = useCallback(() => {
    setActivePhoto(null);
    window.requestAnimationFrame(() => returnFocusRef.current?.focus());
  }, []);

  const openPhoto = useCallback(
    (photo: PhotoCatalogItem, trigger: HTMLButtonElement) => {
      returnFocusRef.current = trigger;
      setActivePhoto(photo);
    },
    []
  );

  useEffect(() => {
    setVisibleCount(Math.min(INITIAL_BATCH_SIZE, photos.length));
  }, [photos.length]);

  useEffect(() => {
    const element = layoutRef.current;
    if (!element) {
      return;
    }

    const updateWidth = () => {
      setContainerWidth(element.clientWidth);
    };

    updateWidth();

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", updateWidth);
      return () => {
        window.removeEventListener("resize", updateWidth);
      };
    }

    const observer = new ResizeObserver(() => {
      updateWidth();
    });

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, []);

  const visiblePhotos = useMemo(() => photos.slice(0, visibleCount), [photos, visibleCount]);
  const hasMoreToLoad = visibleCount < photos.length;
  const baseRowHeight = getTravelAdaptiveBaseRowHeight(containerWidth);
  const deferredZoomPercent = useDeferredValue(zoomPercent);
  const targetRowHeight =
    baseRowHeight *
    (deferredZoomPercent / 100) *
    DEFAULT_ZOOM_DENSITY_MULTIPLIER;

  const onZoomChange = useCallback((nextValue: number) => {
    const normalized = normalizeZoomPercent(nextValue);
    setZoomPercent((current) =>
      current === normalized ? current : normalized
    );
  }, []);

  const eagerPaths = useMemo(
    () => new Set(visiblePhotos.slice(0, PRIORITY_IMAGE_COUNT).map((photo) => photo.path)),
    [visiblePhotos]
  );

  const photoOrdinalByPath = useMemo(
    () => new Map(photos.map((photo, index) => [photo.path, index + 1])),
    [photos]
  );

  const rows = useMemo(
    () =>
      containerWidth ? buildJustifiedRows(visiblePhotos, ratioByPath, containerWidth, targetRowHeight) : [],
    [visiblePhotos, ratioByPath, containerWidth, targetRowHeight]
  );

  const tileImageUrl = useCallback(
    (photo: PhotoCatalogItem, displayWidth: number) => {
      if (transformFallbackByPath[photo.path]) {
        return photo.url;
      }

      return buildTravelRenderUrlForDisplayWidth(photo.url, displayWidth);
    },
    [transformFallbackByPath]
  );

  const onTileImageLoad = useCallback(
    (path: string, event: SyntheticEvent<HTMLImageElement>) => {
      const image = event.currentTarget;
      if (!image.naturalWidth || !image.naturalHeight) {
        return;
      }

      const nextRatio = image.naturalWidth / image.naturalHeight;
      if (!Number.isFinite(nextRatio) || nextRatio <= 0) {
        return;
      }

      setRatioByPath((current) => {
        const currentRatio = current[path];
        if (
          typeof currentRatio === "number" &&
          Math.abs(currentRatio - nextRatio) < 0.002
        ) {
          return current;
        }

        return {
          ...current,
          [path]: nextRatio
        };
      });
    },
    []
  );

  const onTileImageError = useCallback((path: string) => {
    setTransformFallbackByPath((current) => {
      if (current[path]) {
        return current;
      }

      return {
        ...current,
        [path]: true
      };
    });
  }, []);

  const photoOpen = Boolean(activePhoto);
  useEffect(() => {
    if (!photoOpen) return;
    const dialog = modalRef.current;
    dialog?.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      dialog?.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [photoOpen]);

  const activeIndex = activePhoto ? (photoOrdinalByPath.get(activePhoto.path) ?? 1) - 1 : 0;
  function stepPhoto(direction: number) {
    const next = (activeIndex + direction + photos.length) % photos.length;
    setActivePhoto(photos[next]);
  }

  useEffect(() => {
    if (!hasMoreToLoad || !loadMoreRef.current) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const isVisible = entries.some((entry) => entry.isIntersecting);
        if (!isVisible) {
          return;
        }

        setVisibleCount((current) => Math.min(current + BATCH_SIZE, photos.length));
      },
      {
        root: null,
        rootMargin: LOAD_MORE_ROOT_MARGIN
      }
    );

    observer.observe(loadMoreRef.current);

    return () => {
      observer.disconnect();
    };
  }, [hasMoreToLoad, photos.length]);

  return (
    <>
      <div className="photo-stage section">
        <noscript>
          <style>{".photo-zoom-toolbar,.photo-justified-shell,.photo-load-sentinel{display:none}"}</style>
          <ul className="photo-static-list">
            {photos.map(photo => (
              <li key={photo.path}><a href={photo.url}>{photo.alt}</a></li>
            ))}
          </ul>
        </noscript>
        <div className="photo-zoom-toolbar" role="group" aria-label="Travel mosaic zoom controls">
          <div className="photo-zoom-control">
            <span className="eyebrow">Size</span>
            <input
              id="travel-zoom-range"
              className="photo-zoom-slider"
              aria-label="Travel mosaic zoom"
              type="range"
              min={MIN_ZOOM_PERCENT}
              max={MAX_ZOOM_PERCENT}
              step={1}
              value={zoomPercent}
              onInput={(event) => onZoomChange(event.currentTarget.valueAsNumber)}
            />
          </div>
          <button
            type="button"
            className="secondary"
            onClick={() => setZoomPercent(DEFAULT_ZOOM_PERCENT)}
            disabled={zoomPercent === DEFAULT_ZOOM_PERCENT}
          >
            Reset
          </button>
        </div>

        <div ref={layoutRef} className="photo-justified-shell" aria-label="Travel mosaic viewport">
          <div className="photo-justified-rows">
            {rows.map((row, rowIndex) => (
              <div
                key={`photo-row-${rowIndex}`}
                className="photo-justified-row"
                style={{
                  height: `${row.height}px`
                }}
              >
                {row.items.map((tile) => {
                  const eager = eagerPaths.has(tile.photo.path);

                  return (
                    <button
                      key={tile.photo.path}
                      type="button"
                      className="photo-tile photo-justified-tile"
                      style={{
                        width: `${tile.width}px`,
                        height: `${tile.height}px`
                      }}
                      onClick={(event) =>
                        openPhoto(tile.photo, event.currentTarget)
                      }
                      aria-label={`Open photograph ${photoOrdinalByPath.get(tile.photo.path)}. ${tile.photo.alt}`}
                    >
                      <img
                        src={tileImageUrl(tile.photo, tile.width)}
                        alt={tile.photo.alt}
                        loading={eager ? "eager" : "lazy"}
                        fetchPriority={eager ? "high" : "auto"}
                        decoding="async"
                        onLoad={tile.photo.aspectRatio ? undefined : (event) => onTileImageLoad(tile.photo.path, event)}
                        onError={() => onTileImageError(tile.photo.path)}
                      />
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {hasMoreToLoad ? <div ref={loadMoreRef} className="photo-load-sentinel" /> : null}
      </div>

      {activePhoto && (
        <dialog
          ref={modalRef}
          className="gallery-viewer"
          aria-label="Photograph viewer"
          onCancel={closePhoto}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              const bounds = event.currentTarget.getBoundingClientRect();
              if (event.clientX < bounds.left || event.clientX > bounds.right ||
                  event.clientY < bounds.top || event.clientY > bounds.bottom) closePhoto();
            }
          }}
          onKeyDown={(event) => {
            if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
            if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
              event.preventDefault();
              stepPhoto(event.key === "ArrowLeft" ? -1 : 1);
            }
          }}
        >
          <div className="gallery-viewer-controls">
            <span aria-live="polite">{activeIndex + 1} of {photos.length}</span>
            {photos.length > 1 && <>
              <button type="button" aria-label="Previous photograph" onClick={() => stepPhoto(-1)}>←</button>
              <button type="button" aria-label="Next photograph" onClick={() => stepPhoto(1)}>→</button>
            </>}
            <button type="button" onClick={closePhoto} autoFocus>Close</button>
          </div>
          <figure>
            <img src={activePhoto.url} alt={activePhoto.alt} />
            <figcaption>
              {activePhoto.description && <p>{activePhoto.description}</p>}
              {activePhoto.location && <small>{activePhoto.location}</small>}
              {activePhoto.songUrl && <a href={activePhoto.songUrl} target="_blank" rel="noreferrer">
                {activePhoto.songTitle || "Listen on Spotify"} ↗
              </a>}
            </figcaption>
          </figure>
        </dialog>
      )}
    </>
  );
}
