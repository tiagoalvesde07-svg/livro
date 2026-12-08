import type { Config, Context } from "@netlify/functions";
import { getDatabase } from "@netlify/database";
import { hashPassword, serializeBook, type DbBook, type DbPage } from "../lib/helpers.mts";

const db = getDatabase();

export default async (req: Request, context: Context) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const id = context.params.id;
  if (!id) {
    return Response.json({ error: "ID inválido." }, { status: 400 });
  }

  let body: { password?: string };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "JSON inválido." }, { status: 400 });
  }

  const [book] = await db.sql<DbBook>`SELECT * FROM books WHERE id = ${id}`;
  if (!book) {
    return Response.json({ error: "Livro não encontrado." }, { status: 404 });
  }

  if (!book.is_public) {
    return Response.json({ error: "Este livro é privado." }, { status: 403 });
  }

  const password = typeof body.password === "string" ? body.password : "";
  if (book.password_hash && hashPassword(password) !== book.password_hash) {
    return Response.json({ error: "Senha incorreta." }, { status: 401 });
  }

  const pages = await db.sql<DbPage>`
    SELECT * FROM book_pages WHERE book_id = ${id} ORDER BY position ASC
  `;
  return Response.json({ book: serializeBook(book, pages) });
};

export const config: Config = {
  path: "/api/books/:id/verify",
};
