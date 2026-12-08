import type { Config } from "@netlify/functions";
import { getDatabase } from "@netlify/database";
import { serializeBook, type DbBook } from "../lib/helpers.mts";

const db = getDatabase();

export default async (req: Request) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  let body: { tokens?: Record<string, string> };
  try {
    body = await req.json();
  } catch {
    return Response.json({ books: [] });
  }

  const tokens = body.tokens ?? {};
  const entries = Object.entries(tokens).filter(
    ([id, tok]) => typeof id === "string" && typeof tok === "string" && id && tok
  );

  if (entries.length === 0) {
    return Response.json({ books: [] });
  }

  const ids = entries.map(([id]) => id);
  const rows = await db.sql<DbBook>`
    SELECT id, owner_token, title, phrase, person_a, person_b, met_date, start_date,
           dedication, end_message, signature, cover_image, style, password_hash,
           is_public, '' AS music_data, created_at, updated_at
    FROM books
    WHERE id = ANY(${ids})
    ORDER BY updated_at DESC
  `;

  const owned = rows
    .filter((b) => tokens[b.id] === b.owner_token)
    .map((b) => serializeBook(b, []));

  return Response.json({ books: owned });
};

export const config: Config = {
  path: "/api/books/mine",
};
