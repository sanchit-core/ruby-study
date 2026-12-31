// Pure sync transformation logic — no I/O, no Tauri/Neon imports, so it is
// unit-testable in isolation. The sync engine (sync.ts) owns the I/O.

export type TableName = "settings" | "subjects" | "chapters" | "errors";

// Columns shared by the SQLite and Postgres versions of each table.
// `bools` are 0/1 in SQLite but true/false in Postgres.
export const TABLE_DEFS: Record<TableName, { cols: string[]; bools: string[] }> = {
  subjects: {
    cols: ["id", "user_id", "name", "exam_date", "updated_at", "deleted"],
    bools: ["deleted"],
  },
  chapters: {
    cols: [
      "id", "user_id", "subject_id", "name", "marks_weightage", "strength",
      "one_shot_done", "notes_done", "pyq_score", "pyq_correct", "pyq_total",
      "last_revised", "sort_order", "updated_at", "deleted",
    ],
    bools: ["one_shot_done", "notes_done", "deleted"],
  },
  errors: {
    cols: [
      "id", "user_id", "chapter_id", "question", "why_wrong",
      "correct_method", "correct_method_image", "updated_at", "deleted",
    ],
    bools: ["deleted"],
  },
  settings: {
    cols: ["id", "user_id", "key", "value", "updated_at", "deleted"],
    bools: ["deleted"],
  },
};

// SQLite stores booleans as 0/1; Postgres uses true/false.
export function toPgBool(v: unknown): boolean {
  return v === 1 || v === true;
}

export function toLiteBool(v: unknown): number {
  return v === true || v === 1 ? 1 : 0;
}

// SQLite row -> Postgres row (bools 0/1 -> true/false).
export function convertForPush(
  table: TableName,
  row: Record<string, unknown>,
): Record<string, unknown> {
  const { bools } = TABLE_DEFS[table];
  const out: Record<string, unknown> = { ...row };
  for (const b of bools) out[b] = toPgBool(row[b]);
  return out;
}

// Postgres row -> SQLite row (bools true/false -> 0/1).
export function convertForPull(
  table: TableName,
  row: Record<string, unknown>,
): Record<string, unknown> {
  const { bools } = TABLE_DEFS[table];
  const out: Record<string, unknown> = { ...row };
  for (const b of bools) out[b] = toLiteBool(row[b]);
  return out;
}
