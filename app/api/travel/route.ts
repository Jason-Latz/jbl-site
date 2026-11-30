import { imageSize } from "image-size";
import { NextResponse } from "next/server";
import {
  PHOTO_BUCKET,
  encodeStoragePath,
  listPhotoCatalog
} from "@/lib/photos";
import { findPlace } from "@/content/places";
import { requireEditor } from "@/lib/requireEditor";
import { createFreshRouteHandlerClient } from "@/lib/supabaseRoute";

const MAX_FILES_PER_REQUEST = 40;
const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024;

function normalizeFileName(name: string) {
  const withoutExt = name.replace(/\.[^.]+$/, "");
  const cleanBase = withoutExt
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s_-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return cleanBase || "photo";
}

function normalizeNullableText(value: unknown) {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

async function photoDimensions(file: File) {
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const { width, height, orientation } = imageSize(bytes);
    if (!width || !height) return {};
    const rotated = orientation !== undefined && orientation >= 5 && orientation <= 8;
    return {
      pixel_width: rotated ? height : width,
      pixel_height: rotated ? width : height
    };
  } catch {
    // Storage accepts some camera formats whose headers the reader cannot parse.
    return {};
  }
}

function extensionFromFile(file: File) {
  const lowerName = file.name.toLowerCase();
  const extensionMatch = lowerName.match(/(\.[a-z0-9]+)$/);

  if (extensionMatch) {
    return extensionMatch[1];
  }

  switch (file.type) {
    case "image/jpeg":
      return ".jpg";
    case "image/png":
      return ".png";
    case "image/webp":
      return ".webp";
    case "image/gif":
      return ".gif";
    case "image/avif":
      return ".avif";
    case "image/heic":
      return ".heic";
    case "image/heif":
      return ".heif";
    default:
      return "";
  }
}

function validateSpotifyUrl(value: string | null) {
  if (!value) {
    return { valid: true as const, url: null };
  }

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return { valid: false as const, error: "Song URL must be a valid URL." };
  }

  const host = parsed.hostname.toLowerCase();
  const isSpotifyHost = host === "open.spotify.com" || host === "spotify.link";
  const isHttps = parsed.protocol === "https:";

  if (!isSpotifyHost || !isHttps) {
    return {
      valid: false as const,
      error:
        "Song URL must be an https Spotify link (open.spotify.com or spotify.link)."
    };
  }

  return { valid: true as const, url: parsed.toString() };
}

function isStorageNotFoundError(error: {
  message?: string;
  statusCode?: string | number;
}) {
  if (error.statusCode === "404" || error.statusCode === 404) {
    return true;
  }

  const message = (error.message ?? "").toLowerCase();
  return message.includes("not found");
}

export async function GET() {
  const supabase = createFreshRouteHandlerClient();
  const access = await requireEditor(supabase);

  if (!access.allowed) {
    return NextResponse.json(
      { error: access.message },
      { status: access.status }
    );
  }

  const photos = await listPhotoCatalog(
    supabase,
    process.env.NEXT_PUBLIC_SUPABASE_URL
  );

  return NextResponse.json({ photos });
}

export async function POST(request: Request) {
  const supabase = createFreshRouteHandlerClient();
  const access = await requireEditor(supabase);

  if (!access.allowed) {
    return NextResponse.json(
      { error: access.message },
      { status: access.status }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid multipart form data." },
      { status: 400 }
    );
  }

  const files = formData
    .getAll("files")
    .filter((entry): entry is File => entry instanceof File && entry.size > 0);

  if (files.length === 0) {
    return NextResponse.json(
      { error: "Please select at least one image." },
      { status: 400 }
    );
  }

  if (files.length > MAX_FILES_PER_REQUEST) {
    return NextResponse.json(
      { error: `You can upload up to ${MAX_FILES_PER_REQUEST} files per batch.` },
      { status: 400 }
    );
  }

  const uploadedPaths: string[] = [];
  const failed: { name: string; reason: string }[] = [];
  const uploadGroupId = Date.now();

  for (const [index, file] of files.entries()) {
    if (!file.type.startsWith("image/")) {
      failed.push({
        name: file.name || `file-${index + 1}`,
        reason: "Not an image file."
      });
      continue;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      failed.push({
        name: file.name || `file-${index + 1}`,
        reason: "File exceeds 25MB limit."
      });
      continue;
    }

    const extension = extensionFromFile(file);
    const safeName = normalizeFileName(file.name);
    const objectPath = `${uploadGroupId}-${index + 1}-${crypto.randomUUID()}-${safeName}${extension}`;

    const { error: uploadError } = await supabase.storage
      .from(PHOTO_BUCKET)
      .upload(objectPath, file, {
        cacheControl: "31536000",
        upsert: false,
        contentType: file.type || undefined
      });

    if (uploadError) {
      failed.push({
        name: file.name || `file-${index + 1}`,
        reason: uploadError.message
      });
      continue;
    }

    const { error: metadataError } = await supabase.from("photos").upsert(
      {
        storage_path: objectPath,
        ...await photoDimensions(file)
      },
      {
        onConflict: "storage_path"
      }
    );

    if (metadataError) {
      await supabase.storage.from(PHOTO_BUCKET).remove([objectPath]);
      failed.push({
        name: file.name || `file-${index + 1}`,
        reason: `Uploaded image metadata failed: ${metadataError.message}`
      });
      continue;
    }

    uploadedPaths.push(objectPath);
  }

  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const uploaded = uploadedPaths.map((path) => ({
    path,
    url: baseUrl
      ? `${baseUrl}/storage/v1/object/public/${PHOTO_BUCKET}/${encodeStoragePath(
          path
        )}`
      : null
  }));

  const status = uploaded.length === 0 ? 400 : 200;

  return NextResponse.json(
    {
      uploaded,
      uploadedCount: uploaded.length,
      failedCount: failed.length,
      failed
    },
    { status }
  );
}

export async function PATCH(request: Request) {
  const supabase = createFreshRouteHandlerClient();
  const access = await requireEditor(supabase);

  if (!access.allowed) {
    return NextResponse.json(
      { error: access.message },
      { status: access.status }
    );
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const storagePath =
    typeof payload.storagePath === "string" ? payload.storagePath.trim() : "";

  if (!storagePath) {
    return NextResponse.json(
      { error: "storagePath is required." },
      { status: 400 }
    );
  }

  const location = normalizeNullableText(payload.location);
  const description = normalizeNullableText(payload.description);
  const songTitle = normalizeNullableText(payload.songTitle);
  const songUrlInput = normalizeNullableText(payload.songUrl);

  const spotifyValidation = validateSpotifyUrl(songUrlInput);
  if (!spotifyValidation.valid) {
    return NextResponse.json({ error: spotifyValidation.error }, { status: 400 });
  }

  // Optional manual override of the photo's globe location. Only touched when
  // `geoPlace` is present in the body: a gazetteer place name snaps the pin to
  // that place's coordinates (source = manual); an empty value clears it.
  let geoFields: Record<string, unknown> = {};
  if ("geoPlace" in payload) {
    const geoPlaceName = normalizeNullableText(payload.geoPlace);
    if (geoPlaceName === null) {
      geoFields = {
        latitude: null,
        longitude: null,
        geo_place: null,
        geo_region: null,
        geo_country: null,
        geo_confidence: null,
        geo_source: null,
        geo_estimated_at: null
      };
    } else {
      const place = findPlace(geoPlaceName);
      if (!place) {
        return NextResponse.json(
          { error: `Unknown place: ${geoPlaceName}` },
          { status: 400 }
        );
      }
      geoFields = {
        latitude: place.lat,
        longitude: place.lng,
        geo_place: place.name,
        geo_region: place.region ?? null,
        geo_country: place.country ?? null,
        geo_confidence: 1,
        geo_source: "manual",
        geo_estimated_at: new Date().toISOString()
      };
    }
  }

  const { data, error } = await supabase
    .from("photos")
    .upsert(
      {
        storage_path: storagePath,
        location,
        description,
        song_title: songTitle,
        song_url: spotifyValidation.url,
        ...geoFields
      },
      { onConflict: "storage_path" }
    )
    .select(
      "id, storage_path, location, description, song_title, song_url, created_at, latitude, longitude, geo_place, geo_confidence, geo_source"
    )
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  return NextResponse.json({
    photo: {
      id: data.id,
      path: data.storage_path,
      url: baseUrl
        ? `${baseUrl}/storage/v1/object/public/${PHOTO_BUCKET}/${encodeStoragePath(
            data.storage_path
          )}`
        : null,
      location: normalizeNullableText(data.location),
      description: normalizeNullableText(data.description),
      songTitle: normalizeNullableText(data.song_title),
      songUrl: normalizeNullableText(data.song_url),
      createdAt: data.created_at,
      latitude: data.latitude ?? null,
      longitude: data.longitude ?? null,
      geoPlace: normalizeNullableText(data.geo_place),
      geoConfidence: data.geo_confidence ?? null,
      geoSource: normalizeNullableText(data.geo_source)
    }
  });
}

export async function DELETE(request: Request) {
  const supabase = createFreshRouteHandlerClient();
  const access = await requireEditor(supabase);

  if (!access.allowed) {
    return NextResponse.json(
      { error: access.message },
      { status: access.status }
    );
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const storagePath =
    typeof payload.storagePath === "string" ? payload.storagePath.trim() : "";

  if (!storagePath) {
    return NextResponse.json(
      { error: "storagePath is required." },
      { status: 400 }
    );
  }

  const { error: storageDeleteError } = await supabase.storage
    .from(PHOTO_BUCKET)
    .remove([storagePath]);

  if (
    storageDeleteError &&
    !isStorageNotFoundError({
      message: storageDeleteError.message,
      statusCode: storageDeleteError.statusCode
    })
  ) {
    return NextResponse.json(
      { error: storageDeleteError.message },
      { status: 500 }
    );
  }

  const { error: metadataDeleteError } = await supabase
    .from("photos")
    .delete()
    .eq("storage_path", storagePath);

  if (metadataDeleteError) {
    return NextResponse.json(
      { error: metadataDeleteError.message },
      { status: 500 }
    );
  }

  return NextResponse.json({
    deleted: true,
    path: storagePath
  });
}
