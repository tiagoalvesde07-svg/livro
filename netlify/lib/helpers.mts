import { createHash, randomBytes } from "node:crypto";

export function uid(len = 8): string {
  return randomBytes(len).toString("base64url").slice(0, len);
}

export function hashPassword(password: string): string {
  return createHash("sha256").update(password).digest("hex");
}

export interface DbBook {
  id: string;
  owner_token: string;
  title: string;
  phrase: string;
  person_a: string;
  person_b: string;
  met_date: string;
  start_date: string;
  dedication: string;
  end_message: string;
  signature: string;
  cover_image: string;
  style: string;
  password_hash: string;
  is_public: boolean;
  music_data: string;
  created_at: string;
  updated_at: string;
}

export interface DbPage {
  id: string;
  book_id: string;
  position: number;
  type: string;
  title: string;
  text: string;
  image_data: string;
  caption: string;
}

export function serializeBook(b: DbBook, pages: DbPage[] = []) {
  return {
    id: b.id,
    title: b.title,
    phrase: b.phrase,
    a: b.person_a,
    b: b.person_b,
    met: b.met_date,
    start: b.start_date,
    ded: b.dedication,
    end: b.end_message,
    sign: b.signature,
    cover: b.cover_image,
    style: b.style,
    hasPassword: Boolean(b.password_hash),
    pub: b.is_public,
    music: b.music_data,
    createdAt: b.created_at,
    updatedAt: b.updated_at,
    pages: pages.map((p) => ({
      id: p.id,
      type: p.type,
      title: p.title,
      text: p.text,
      img: p.image_data,
      cap: p.caption,
    })),
  };
}
