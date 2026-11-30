import { fetchPublicPhotos } from "@/lib/photos";
import PhotoMosaic from "@/components/PhotoMosaic";
import "./photography.css";
import type { Metadata } from "next";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Photography",
  description: "Travel photography and occasional still life by Jason Latz."
};

export default async function PhotographyPage() {
  const photos = await fetchPublicPhotos();

  return (
    <section className="section photography-section">
      <header className="page-header">
        <h1>Photography</h1>
      </header>

      {photos.length === 0 ? (
        <div className="card section">
          <p>No photographs published yet.</p>
        </div>
      ) : (
        <PhotoMosaic photos={photos} />
      )}
    </section>
  );
}
