import type { Config, Context } from "@netlify/functions";
import { getDatabase } from "@netlify/database";
import { uid, type DbBook, type DbPage } from "../lib/helpers.mts";

const db = getDatabase();

export default async (req: Request, context: Context) => {
  const bookId = context.params.id;
  const pageId = context.params.pageId;
  const ownerToken = req.headers.get("x-owner-token") ?? "";

  if (!bookId) {
    return Response.json({ error: "ID do livro inválido." }, { status: 400 });
  }

  const [book] = await db.sql<DbBook>`SELECT id, owner_token FROM books WHERE id = ${bookId}`;
  if (!book) {
    return Response.json({ error: "Livro não encontrado." }, { status: 404 });
  }
  if (!ownerToken || ownerToken !== book.owner_token) {
    return Response.json({ error: "Sem permissão." }, { status: 403 });
  }

  if (req.method === "POST" && !pageId) {
    const body = await req.json().catch(() => ({}));
    const type = typeof body.type === "string" ? body.type : "text";
    const title = typeof body.title === "string" ? body.title : "Nova página";

    const [maxRow] = await db.sql<{ max_pos: number | null }>`
      SELECT MAX(position) AS max_pos FROM book_pages WHERE book_id = ${bookId}
    `;
    const pos = (maxRow?.max_pos ?? -1) + 1;
    const newId = uid(8);

    const [page] = await db.sql<DbPage>`
      INSERT INTO book_pages (id, book_id, position, type, title)
      VALUES (${newId}, ${bookId}, ${pos}, ${type}, ${title})
      RETURNING *
    `;
    await db.sql`UPDATE books SET updated_at = NOW() WHERE id = ${bookId}`;

    return Response.json(
      {
        page: {
          id: page.id,
          type: page.type,
          title: page.title,
          text: page.text,
          img: page.image_data,
          cap: page.caption,
        },
      },
      { status: 201 }
    );
  }

  if (req.method === "PUT" && !pageId) {
    const body = await req.json().catch(() => ({}));
    const order = Array.isArray(body.order) ? body.order : [];

    const client = await db.pool.connect();
    try {
      await client.query("BEGIN");
      for (let i = 0; i < order.length; i++) {
        await client.query(
          `UPDATE book_pages SET position = $1 WHERE id = $2 AND book_id = $3`,
          [i, String(order[i]), bookId]
        );
      }
      await client.query(`UPDATE books SET updated_at = NOW() WHERE id = $1`, [bookId]);
      await client.query("COMMIT");
      return Response.json({ ok: true });
    } catch (err) {
      await client.query("ROLLBACK");
      console.error("Reorder error:", err);
      return Response.json({ error: "Erro ao reordenar páginas." }, { status: 500 });
    } finally {
      client.release();
    }
  }

  if (req.method === "PATCH" && pageId) {
    const [existing] = await db.sql<DbPage>`
      SELECT * FROM book_pages WHERE id = ${pageId} AND book_id = ${bookId}
    `;
    if (!existing) {
      return Response.json({ error: "Página não encontrada." }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const type = typeof body.type === "string" ? body.type : existing.type;
    const title = typeof body.title === "string" ? body.title : existing.title;
    const text = typeof body.text === "string" ? body.text : existing.text;
    const image_data = typeof body.img === "string" ? body.img : existing.image_data;
    const caption = typeof body.cap === "string" ? body.caption : existing.caption;

    const [updated] = await db.sql<DbPage>`
      UPDATE book_pages
      SET type = ${type},
          title = ${title},
          text = ${text},
          image_data = ${image_data},
          caption = ${caption}
      WHERE id = ${pageId} AND book_id = ${bookId}
      RETURNING *
    `;
    await db.sql`UPDATE books SET updated_at = NOW() WHERE id = ${bookId}`;

    return Response.json({
      page: {
        id: updated.id,
        type: updated.type,
        title: updated.title,
        text: updated.text,
        img: updated.image_data,
        cap: updated.caption,
      },
    });
  }

  if (req.method === "DELETE" && pageId) {
    await db.sql`DELETE FROM book_pages WHERE id = ${pageId} AND book_id = ${bookId}`;
    await db.sql`UPDATE books SET updated_at = NOW() WHERE id = ${bookId}`;
    return Response.json({ ok: true });
  }

  return new Response("Method not allowed", { status: 405 });
};

export const config: Config = {
  path: ["/api/books/:id/pages", "/api/books/:id/pages/:pageId"],
};
