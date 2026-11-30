import type { Metadata } from "next";
import { BOOKS, type BookShelfName } from "@/content/books";
import "./books.css";

export const metadata: Metadata = {
  title: "Books",
  description: "Favorites and current reads from Jason Latz’s bookshelf."
};

const shelves: [BookShelfName, string][] = [["current", "Currently reading"], ["favorites", "Favorites"]];

export default function BooksPage() {
  return (
    <article className="book-list">
      <h1>Books</h1>
      {shelves.map(([shelf, title]) => (
        <section key={shelf}>
          <h2>{title}</h2>
          <ul>
            {BOOKS.filter(book => book.shelf === shelf && !book.filler).map(book => (
              <li key={book.title}>
                <span aria-hidden="true" className="book-spine" style={{ background: book.spineColor }} />
                <div>
                  <h3>{book.title}</h3>
                  <p>{book.author}</p>
                  {book.review && <p>{book.review}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </article>
  );
}
