import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cache } from "react";
export { buildPublicRenderUrl } from "./photo-url";

export const PHOTO_BUCKET = "photos";

export type PhotoCatalogItem = {
  id: string | null;
  path: string;
  url: string;
  alt: string;
  location: string | null;
  description: string | null;
  songTitle: string | null;
  songUrl: string | null;
  createdAt: string | null;
  aspectRatio: number | null;
  // Estimated capture location for the travel globe (see lib/travelGlobe.ts).
  latitude: number | null;
  longitude: number | null;
  geoPlace: string | null;
  geoConfidence: number | null;
  geoSource: string | null;
};

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const IMAGE_NAME_PATTERN = /\.(avif|gif|heic|heif|jpe?g|png|webp)$/i;
const MAX_PHOTO_CATALOG_ITEMS = 1000;

type ListedPhotoObject = {
  name: string;
  createdAt: string | null;
};

type PublicPhotoUrlItem = {
  path: string;
  url: string;
};

let cachedPublicSupabaseClient: SupabaseClient | null | undefined;

const getSupabase = () => {
  if (cachedPublicSupabaseClient !== undefined) {
    return cachedPublicSupabaseClient;
  }

  if (!supabaseUrl || !supabaseKey) {
    cachedPublicSupabaseClient = null;
    return cachedPublicSupabaseClient;
  }

  cachedPublicSupabaseClient = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false }
  });

  return cachedPublicSupabaseClient;
};

export function encodeStoragePath(path: string) {
  return path.split("/").map(encodeURIComponent).join("/");
}

function normalizeText(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function buildPhotoAlt(metadata: Pick<MetadataRow, "description" | "location" | "geo_place" | "geo_source"> | undefined) {
  const description = normalizeText(metadata?.description);
  if (description) {
    return description;
  }

  const place = normalizeText(metadata?.location);
  if (place) {
    return `Travel photograph from ${place}`;
  }

  const estimatedPlace = normalizeText(metadata?.geo_place);
  if (estimatedPlace && (metadata?.geo_source === "manual" || metadata?.geo_source === "exif")) {
    return `Travel photograph from ${estimatedPlace}`;
  }
  return estimatedPlace
    ? `Travel photograph estimated near ${estimatedPlace}`
    : "Travel photograph";
}

type MetadataRow = {
  id: string;
  storage_path: string;
  pixel_width: number | null;
  pixel_height: number | null;
  location: string | null;
  description: string | null;
  song_title: string | null;
  song_url: string | null;
  created_at: string | null;
  latitude: number | null;
  longitude: number | null;
  geo_place: string | null;
  geo_confidence: number | null;
  geo_source: string | null;
};

function normalizeStorageListLimit(limit: number) {
  if (!Number.isFinite(limit)) {
    return MAX_PHOTO_CATALOG_ITEMS;
  }

  const bounded = Math.floor(limit);
  return Math.min(MAX_PHOTO_CATALOG_ITEMS, Math.max(1, bounded));
}

function buildPublicPhotoUrl(baseUrl: string, path: string) {
  return `${baseUrl}/storage/v1/object/public/${PHOTO_BUCKET}/${encodeStoragePath(
    path
  )}`;
}

async function listRecentPhotoObjects(
  supabase: SupabaseClient,
  limit: number
) {
  const { data, error } = await supabase.storage.from(PHOTO_BUCKET).list("", {
    limit: normalizeStorageListLimit(limit),
    offset: 0,
    sortBy: { column: "created_at", order: "desc" }
  });

  if (error || !data) {
    return [] as ListedPhotoObject[];
  }

  return data.flatMap((entry) => {
    if (
      typeof entry.name !== "string" ||
      !IMAGE_NAME_PATTERN.test(entry.name)
    ) {
      return [];
    }

    return [
      {
        name: entry.name,
        createdAt: entry.created_at ?? null
      }
    ];
  });
}

export async function listPhotoCatalog(
  supabase: SupabaseClient,
  baseUrl: string | undefined
) {
  if (!baseUrl) {
    return [] as PhotoCatalogItem[];
  }

  const imageObjects = await listRecentPhotoObjects(
    supabase,
    MAX_PHOTO_CATALOG_ITEMS
  );

  const paths = imageObjects.map((entry) => entry.name);
  const metadataByPath = new Map<string, MetadataRow>();

  if (paths.length > 0) {
    const { data: metadataRows } = await supabase
      .from("photos")
      .select(
        "id, storage_path, pixel_width, pixel_height, location, description, song_title, song_url, created_at, latitude, longitude, geo_place, geo_confidence, geo_source"
      )
      .in("storage_path", paths);

    for (const row of (metadataRows ?? []) as MetadataRow[]) {
      metadataByPath.set(row.storage_path, row);
    }
  }

  const photos = imageObjects.map((entry) => {
    const path = entry.name;
    const metadata = metadataByPath.get(path);

    return {
      id: metadata?.id ?? null,
      path,
      url: buildPublicPhotoUrl(baseUrl, path),
      alt: buildPhotoAlt(metadata),
      aspectRatio: metadata?.pixel_width && metadata.pixel_height
        ? metadata.pixel_width / metadata.pixel_height : null,
      location: normalizeText(metadata?.location),
      description: normalizeText(metadata?.description),
      songTitle: normalizeText(metadata?.song_title),
      songUrl: normalizeText(metadata?.song_url),
      createdAt: metadata?.created_at ?? entry.createdAt ?? null,
      latitude: metadata?.latitude ?? null,
      longitude: metadata?.longitude ?? null,
      geoPlace: normalizeText(metadata?.geo_place),
      geoConfidence: metadata?.geo_confidence ?? null,
      geoSource: normalizeText(metadata?.geo_source)
    };
  });

  return photos as PhotoCatalogItem[];
}

export async function listRecentPublicPhotoUrls(
  supabase: SupabaseClient,
  baseUrl: string | undefined,
  limit: number
) {
  if (!baseUrl) {
    return [] as PublicPhotoUrlItem[];
  }

  const imageObjects = await listRecentPhotoObjects(supabase, limit);

  return imageObjects.map((entry) => ({
    path: entry.name,
    url: buildPublicPhotoUrl(baseUrl, entry.name)
  }));
}

export const fetchPublicPhotos = cache(async () => {
  const supabase = getSupabase();
  if (!supabase || !supabaseUrl) {
    return [] as PhotoCatalogItem[];
  }

  return listPhotoCatalog(supabase, supabaseUrl);
});

export const fetchRecentPublicPhotoUrls = cache(async (limit: number) => {
  const supabase = getSupabase();
  if (!supabase || !supabaseUrl) {
    return [] as PublicPhotoUrlItem[];
  }

  return listRecentPublicPhotoUrls(supabase, supabaseUrl, limit);
});
