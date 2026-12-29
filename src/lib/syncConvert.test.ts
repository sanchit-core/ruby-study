import { describe, it, expect } from "vitest";
import {
  toPgBool,
  toLiteBool,
  convertForPush,
  convertForPull,
  TABLE_DEFS,
} from "./syncConvert";

describe("sync boolean conversions", () => {
  it("toPgBool maps SQLite 0/1 to Postgres booleans", () => {
    expect(toPgBool(1)).toBe(true);
    expect(toPgBool(0)).toBe(false);
    expect(toPgBool(true)).toBe(true);
    expect(toPgBool(false)).toBe(false);
  });

  it("toLiteBool maps Postgres booleans to SQLite 0/1", () => {
    expect(toLiteBool(true)).toBe(1);
    expect(toLiteBool(false)).toBe(0);
    expect(toLiteBool(1)).toBe(1);
    expect(toLiteBool(0)).toBe(0);
  });
});

describe("convertForPush / convertForPull", () => {
  it("round-trips chapter booleans without losing other data", () => {
    const pgRow = {
      id: "x",
      user_id: "u",
      subject_id: "s",
      name: "Ch",
      marks_weightage: 10,
      strength: "weak",
      one_shot_done: true,
      notes_done: false,
      pyq_score: 75.5,
      pyq_correct: 15,
      pyq_total: 20,
      last_revised: null,
      updated_at: "2026-01-01T00:00:00Z",
      deleted: false,
    };
    const lite = convertForPull("chapters", pgRow);
    expect(lite.one_shot_done).toBe(1);
    expect(lite.notes_done).toBe(0);
    expect(lite.deleted).toBe(0);
    // non-boolean fields pass through untouched
    expect(lite.pyq_score).toBe(75.5);
    expect(lite.strength).toBe("weak");

    const back = convertForPush("chapters", lite);
    expect(back.one_shot_done).toBe(true);
    expect(back.notes_done).toBe(false);
    expect(back.deleted).toBe(false);
    expect(back.pyq_score).toBe(75.5);
  });

  it("only converts the declared boolean columns", () => {
    const subj = convertForPull("subjects", { deleted: true, name: "Math" });
    expect(subj.deleted).toBe(1); // declared bool: true -> 1
    expect(subj.name).toBe("Math"); // non-bool passes through untouched
  });

  it("every table def carries id, updated_at, deleted (and deleted is a bool)", () => {
    for (const def of Object.values(TABLE_DEFS)) {
      expect(def.cols).toContain("id");
      expect(def.cols).toContain("updated_at");
      expect(def.cols).toContain("deleted");
      expect(def.bools).toContain("deleted");
    }
  });
});
