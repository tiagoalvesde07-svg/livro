import type { Config, Context } from "@netlify/functions";
import { getDatabase } from "@netlify/database";
import { hashPassword, serializeBook, type DbBook, type DbPage } from "../lib/helpers.mts";

const db = getDatabase();

export default async (req: Request, context: Context) => {
  const id = context.params.id;
  if (!id) {
    return Response.json({ error: "ID inválido." }, { status: 400 });
  }

  const ownerToken = req.headers.get("x-owner-token") ?? "";
  const [book] = await db.sql<DbBook>`SELECT * FROM books WHERE id = ${id}`;

  if (!book) {
    return Response.json({ error: "Livro não encontrado." }, { status: 404 });
  }

  const isOwner = Boolean(ownerToken && ownerToken === book.owner_token);

  if (req.method === "GET") {
    if (!isOwner && !book.is_public) {
      return Response.json({ error: "Este livro é privado." }, { status: 403 });
    }

    if (!isOwner && book.password_hash) {
      return Response.json({
        locked: true,
        id: book.id,
        title: book.title,
        a: book.person_a,
        b: book.person_b,
        style: book.style,
        hasPassword: true,
      });
    }

    const pages = await db.sql<DbPage>`
      SELECT * FROM book_pages WHERE book_id = ${id} ORDER BY position ASC
    `;
    return Response.json({ book: serializeBook(book, pages), isOwner });
  }

  if (!isOwner) {
    return Response.json({ error: "Sem permissão para alterar este livro." }, { status: 403 });
  }

  if (req.method === "PATCH") {
    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return Response.json({ error: "JSON inválido." }, { status: 400 });
    }

    const title = typeof body.title === "string" ? body.title : book.title;
    const phrase = typeof body.phrase === "string" ? body.phrase : book.phrase;
    const person_a = typeof body.a === "string" ? body.a : book.person_a;
    const person_b = typeof body.b === "string" ? body.b : book.person_b;
    const met_date = typeof body.met === "string" ? body.met : book.met_date;
    const start_date = typeof body.start === "string" ? body.start : book.start_date;
    const dedication = typeof body.ded === "string" ? body.ded : book.dedication;
    const end_message = typeof body.end === "string" ? body.end : book.end_message;
    const signature = typeof body.sign === "string" ? body.sign : book.signature;
    const cover_image = typeof body.cover === "string" ? body.cover : book.cover_image;
    const style = typeof body.style === "string" ? body.style : book.style;
    const is_public = typeof body.pub === "boolean" ? body.pub : book.is_public;
    const music_data = typeof body.music === "string" ? body.music : book.music_data;

    let password_hash = book.password_hash;
    if (typeof body.password === "string") {
      password_hash = body.password ? hashPassword(body.password) : "";
    }

    const [updated] = await db.sql<DbBook>`
      UPDATE books
      SET title = ${title},
          phrase = ${phrase},
          person_a = ${person_a},
          person_b = ${person_b},
          met_date = ${met_date},
          start_date = ${start_date},
          dedication = ${dedication},
          end_message = ${end_message},
          signature = ${signature},
          cover_image = ${cover_image},
          style = ${style},
          is_public = ${is_public},
          music_data = ${music_data},
          password_hash = ${password_hash},
          updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `;

    const pages = await db.sql<DbPage>`
      SELECT * FROM book_pages WHERE book_id = ${id} ORDER BY position ASC
    `;
    return Response.json({ book: serializeBook(updated, pages) });
  }

  if (req.method === "DELETE") {
    await db.sql`DELETE FROM books WHERE id = ${id}`;
    return Response.json({ ok: true });
  }

  return new Response("Method not allowed", { status: 405 });
};

export const config: Config = {
  path: "/api/books/:id",
};
