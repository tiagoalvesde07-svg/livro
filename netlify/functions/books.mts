import type { Config } from "@netlify/functions";
import { getDatabase } from "@netlify/database";
import { uid, serializeBook, type DbBook, type DbPage } from "../lib/helpers.mts";

const db = getDatabase();

const PRESET_PAGES = [
  ["Capítulo 1 — Como tudo começou", "text"],
  ["Capítulo 2 — Nossos momentos", "photo"],
  ["Capítulo 3 — O que eu nunca te digo", "letter"],
  ["Capítulo 4 — Nossas lembranças", "photo"],
  ["Capítulo 5 — Meu futuro com você", "text"],
] as const;

export default async (req: Request) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const bookId = uid(8);
  const ownerToken = uid(24);

  const client = await db.pool.connect();
  try {
    await client.query("BEGIN");

    const bookRes = await client.query<DbBook>(
      `INSERT INTO books (id, owner_token) VALUES ($1, $2) RETURNING *`,
      [bookId, ownerToken]
    );
    const book = bookRes.rows[0];

    const pages: DbPage[] = [];
    for (let i = 0; i < PRESET_PAGES.length; i++) {
      const [title, type] = PRESET_PAGES[i];
      const pageId = uid(8);
      const pageRes = await client.query<DbPage>(
        `INSERT INTO book_pages (id, book_id, position, type, title)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [pageId, bookId, i, type, title]
      );
      pages.push(pageRes.rows[0]);
    }

    await client.query("COMMIT");
    return Response.json(
      { book: serializeBook(book, pages), ownerToken },
      { status: 201 }
    );
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Error creating book:", err);
    return Response.json({ error: "Erro ao criar livro." }, { status: 500 });
  } finally {
    client.release();
  }
};

export const config: Config = {
  path: "/api/books",
};
