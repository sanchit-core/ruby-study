import Database from "@tauri-apps/plugin-sql";
import type { Chapter, Subject } from "./types";
import { emitLocalChange } from "./syncBus";

// Local SQLite is the device source of truth. The connection string is relative
// to the app data dir; tauri-plugin-sql runs the registered migrations on load.
const DB_PATH = "sqlite:rubystudy.db";

let dbPromise: Promise<Database> | null = null;

export function getDb(): Promise<Database> {
  if (!dbPromise) {
    dbPromise = Database.load(DB_PATH);
  }
  return dbPromise;
}

function now(): string {
  return new Date().toISOString();
}

// ----------------------------- Subjects -----------------------------

export async function listSubjects(userId: string): Promise<Subject[]> {
  const db = await getDb();
  return db.select<Subject[]>(
    "SELECT * FROM subjects WHERE user_id = $1 AND deleted = 0 ORDER BY name COLLATE NOCASE",
    [userId],
  );
}

export async function createSubject(
  userId: string,
  name: string,
  examDate: string | null = null,
): Promise<Subject> {
  const db = await getDb();
  const row: Subject = {
    id: crypto.randomUUID(),
    user_id: userId,
    name,
    exam_date: examDate,
    updated_at: now(),
    deleted: 0,
    dirty: 1,
  };
  await db.execute(
    `INSERT INTO subjects (id, user_id, name, exam_date, updated_at, deleted, dirty)
     VALUES ($1, $2, $3, $4, $5, 0, 1)`,
    [row.id, row.user_id, row.name, row.exam_date, row.updated_at],
  );
  emitLocalChange();
  return row;
}

const SUBJECT_COLUMNS = ["name", "exam_date"] as const;

export async function updateSubject(
  id: string,
  patch: { name?: string; exam_date?: string | null },
): Promise<void> {
  const db = await getDb();
  const sets: string[] = [];
  const vals: unknown[] = [];
  let i = 1;
  for (const key of SUBJECT_COLUMNS) {
    if (key in patch) {
      sets.push(`${key} = $${i}`);
      vals.push((patch as Record<string, unknown>)[key] ?? null);
      i++;
    }
  }
  if (sets.length === 0) return;
  sets.push(`updated_at = $${i}`);
  vals.push(now());
  i++;
  sets.push("dirty = 1");
  await db.execute(`UPDATE subjects SET ${sets.join(", ")} WHERE id = $${i}`, [
    ...vals,
    id,
  ]);
  emitLocalChange();
}

export async function deleteSubject(id: string): Promise<void> {
  const db = await getDb();
  await db.execute(
    "UPDATE subjects SET deleted = 1, updated_at = $1, dirty = 1 WHERE id = $2",
    [now(), id],
  );
  // Cascade: soft-delete the subject's chapters too, so they don't linger.
  await db.execute(
    "UPDATE chapters SET deleted = 1, updated_at = $1, dirty = 1 WHERE subject_id = $2 AND deleted = 0",
    [now(), id],
  );
  emitLocalChange();
}

// ----------------------------- Chapters -----------------------------

export async function listChapters(userId: string): Promise<Chapter[]> {
  const db = await getDb();
  return db.select<Chapter[]>(
    "SELECT * FROM chapters WHERE user_id = $1 AND deleted = 0 ORDER BY name COLLATE NOCASE",
    [userId],
  );
}

export interface ChapterInput {
  name?: string;
  marks_weightage?: number | null;
  strength?: string | null;
  one_shot_done?: boolean;
  notes_done?: boolean;
  pyq_score?: number | null;
  pyq_correct?: number | null;
  pyq_total?: number | null;
  last_revised?: string | null;
}

export async function createChapter(
  userId: string,
  subjectId: string,
  input: ChapterInput,
): Promise<Chapter> {
  const db = await getDb();
  const row: Chapter = {
    id: crypto.randomUUID(),
    user_id: userId,
    subject_id: subjectId,
    name: input.name ?? "",
    marks_weightage: input.marks_weightage ?? null,
    // New chapters start as "not started" unless told otherwise.
    strength: (input.strength as Chapter["strength"]) ?? "not_started",
    one_shot_done: input.one_shot_done ? 1 : 0,
    notes_done: input.notes_done ? 1 : 0,
    pyq_score: input.pyq_score ?? null,
    pyq_correct: input.pyq_correct ?? null,
    pyq_total: input.pyq_total ?? null,
    last_revised: input.last_revised ?? null,
    updated_at: now(),
    deleted: 0,
    dirty: 1,
  };
  await db.execute(
    `INSERT INTO chapters (id, user_id, subject_id, name, marks_weightage, strength,
       one_shot_done, notes_done, pyq_score, pyq_correct, pyq_total, last_revised,
       updated_at, deleted, dirty)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,0,1)`,
    [
      row.id,
      row.user_id,
      row.subject_id,
      row.name,
      row.marks_weightage,
      row.strength,
      row.one_shot_done,
      row.notes_done,
      row.pyq_score,
      row.pyq_correct,
      row.pyq_total,
      row.last_revised,
      row.updated_at,
    ],
  );
  emitLocalChange();
  return row;
}

// Paste-list add: create many chapters from a block of newline/comma-separated names.
export async function createChaptersBulk(
  userId: string,
  subjectId: string,
  names: string[],
): Promise<Chapter[]> {
  const created: Chapter[] = [];
  for (const name of names) {
    created.push(await createChapter(userId, subjectId, { name }));
  }
  return created;
}

const CHAPTER_COLUMNS = [
  "name",
  "marks_weightage",
  "strength",
  "one_shot_done",
  "notes_done",
  "pyq_score",
  "pyq_correct",
  "pyq_total",
  "last_revised",
] as const;

export async function updateChapter(
  id: string,
  patch: ChapterInput,
): Promise<void> {
  const db = await getDb();
  const sets: string[] = [];
  const vals: unknown[] = [];
  let i = 1;
  for (const key of CHAPTER_COLUMNS) {
    if (key in patch) {
      const v = (patch as Record<string, unknown>)[key];
      if (key === "one_shot_done" || key === "notes_done") {
        sets.push(`${key} = $${i}`);
        vals.push(v ? 1 : 0);
      } else {
        sets.push(`${key} = $${i}`);
        vals.push(v ?? null);
      }
      i++;
    }
  }
  if (sets.length === 0) return;
  sets.push(`updated_at = $${i}`);
  vals.push(now());
  i++;
  sets.push("dirty = 1");
  await db.execute(`UPDATE chapters SET ${sets.join(", ")} WHERE id = $${i}`, [
    ...vals,
    id,
  ]);
  emitLocalChange();
}

export async function deleteChapter(id: string): Promise<void> {
  const db = await getDb();
  await db.execute(
    "UPDATE chapters SET deleted = 1, updated_at = $1, dirty = 1 WHERE id = $2",
    [now(), id],
  );
  emitLocalChange();
}
