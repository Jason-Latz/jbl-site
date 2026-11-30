import "./travel.css";
import TravelGlobeStage from "@/components/travel/TravelGlobeStage";
import { fetchGlobePlaces, type GlobePlace } from "@/lib/travelGlobe";

export const metadata = {
  title: "Travel",
  description: "A globe of the places Jason has been — and the photos from each."
};

// Revalidate hourly so newly geolocated photos appear without a redeploy.
export const revalidate = 3600;

// The place list, server-rendered and handed to the client stage as children so
// it is always in the HTML — crawlable, no-JS friendly, and the designed
// fallback for no-WebGL / reduced-motion visitors.
function PlaceList({ places }: { places: GlobePlace[] }) {
  return (
    <div className="travel-directory">
      <h2>Explore by place</h2>
      <p>Open a place to see its photos and details.</p>
      <ul className="travel-directory-list">
        {places.map((place) => (
          <li key={place.key}>
            <details>
              <summary>
                <span>{place.name}{place.region ? `, ${place.region}` : ""}</span>
                <span>{place.photoCount} {place.photoCount === 1 ? "photo" : "photos"}</span>
              </summary>
              <div className="travel-directory-content">
                {place.note ? <p>{place.note}</p> : null}
                {place.when ? <p>{place.when}</p> : null}
                {place.hasPhotos ? (
                  <ol>
                    {place.photos.map((photo, index) => (
                      <li key={photo.path}>
                        <a href={photo.url}>{photo.alt || `Photo ${index + 1}`}</a>
                        <p className="travel-directory-source">
                          {photo.source === "exif" ? "Located from photo GPS" : photo.source === "manual" ? "Location set by hand" : photo.source === "geocode" ? "Location geocoded" : photo.source === "ai" ? "Location estimated from image" : "Location source unknown"}
                        </p>
                        {photo.songUrl ? <p><a href={photo.songUrl}>{photo.songTitle ?? "Listen to the song"}</a></p> : null}
                      </li>
                    ))}
                  </ol>
                ) : <p>No photos placed here yet.</p>}
              </div>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function TravelPage() {
  const places = await fetchGlobePlaces();
  const withPhotos = places.filter((p) => p.hasPhotos);
  const photoTotal = withPhotos.reduce((sum, p) => sum + p.photoCount, 0);

  return (
    <section className="section travel-section">
      <header className="page-header">
        <p className="eyebrow">Travel</p>
        <h1>Places I&apos;ve Been</h1>
        <p className="standfirst">
          {photoTotal > 0
            ? `${photoTotal} photos from places I’ve visited. Explore the globe or browse by place below.`
            : "Explore the globe or browse by place below."}
        </p>
      </header>

      <TravelGlobeStage places={places}>
        <PlaceList places={places} />
      </TravelGlobeStage>
    </section>
  );
}
