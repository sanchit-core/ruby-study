import { describe, it, expect } from "vitest";
import {
  pyqPercent,
  isTicked,
  daysUntil,
  compareForStudy,
  nextExamDate,
} from "./derive";
import type { Chapter } from "./types";

// Minimal chapter factory; override only the fields a test cares about.
function ch(overrides: Partial<Chapter> = {}): Chapter {
  return {
    id: "id",
    user_id: "u",
    subject_id: "s",
    name: "Chapter",
    marks_weightage: null,
    strength: "not_started",
    one_shot_done: 0,
    notes_done: 0,
    pyq_score: null,
    pyq_correct: null,
    pyq_total: null,
    last_revised: null,
    sort_order: 0,
    updated_at: "",
    deleted: 0,
    dirty: 0,
    ...overrides,
  };
}

describe("pyqPercent (derived from correct/total)", () => {
  it("computes (correct / total) * 100", () => {
    expect(pyqPercent(45, 50)).toBe(90);
    expect(pyqPercent(1, 3)).toBeCloseTo(33.333, 2);
    expect(pyqPercent(0, 10)).toBe(0);
    expect(pyqPercent(10, 10)).toBe(100);
  });

  it("is null when total is 0 or null, or correct is null (no divide-by-zero)", () => {
    expect(pyqPercent(5, 0)).toBeNull();
    expect(pyqPercent(5, null)).toBeNull();
    expect(pyqPercent(null, 10)).toBeNull();
    expect(pyqPercent(null, null)).toBeNull();
  });
});

describe("isTicked (derived, never stored)", () => {
  const done = { one_shot_done: 1, notes_done: 1, pyq_score: 60 };

  it("ticks only when all three hold", () => {
    expect(isTicked(done, 60)).toBe(true); // pyq == target counts as met
    expect(isTicked({ ...done, one_shot_done: 0 }, 60)).toBe(false);
    expect(isTicked({ ...done, notes_done: 0 }, 60)).toBe(false);
    expect(isTicked({ ...done, pyq_score: null }, 60)).toBe(false);
  });

  it("respects different targets (target is never hardcoded)", () => {
    expect(isTicked({ ...done, pyq_score: 60 }, 60)).toBe(true);
    expect(isTicked({ ...done, pyq_score: 59 }, 60)).toBe(false);
    expect(isTicked({ ...done, pyq_score: 40 }, 40)).toBe(true);
    expect(isTicked({ ...done, pyq_score: 39 }, 40)).toBe(false);
    expect(isTicked({ ...done, pyq_score: 95 }, 80)).toBe(true);
    expect(isTicked({ ...done, pyq_score: 79 }, 80)).toBe(false);
  });
});

describe("daysUntil", () => {
  const from = new Date("2026-01-15T23:00:00");

  it("is null for missing or invalid dates", () => {
    expect(daysUntil(null)).toBeNull();
    expect(daysUntil("")).toBeNull();
    expect(daysUntil("not-a-date")).toBeNull();
  });

  it("counts whole calendar days, ignoring time-of-day", () => {
    expect(daysUntil("2026-01-16", from)).toBe(1);
    expect(daysUntil("2026-01-15", from)).toBe(0); // same calendar day
    expect(daysUntil("2026-01-20", from)).toBe(5);
  });

  it("is negative for past dates", () => {
    expect(daysUntil("2026-01-10", from)).toBe(-5);
  });
});

describe("compareForStudy (Today ordering)", () => {
  const T = 60;

  it("puts not-ticked before ticked", () => {
    const ticked = ch({ one_shot_done: 1, notes_done: 1, pyq_score: 90 });
    const unticked = ch();
    expect(compareForStudy(unticked, ticked, T)).toBeLessThan(0);
    expect(compareForStudy(ticked, unticked, T)).toBeGreaterThan(0);
  });

  it("puts weak/unstarted before strong (among not-ticked)", () => {
    const weak = ch({ strength: "weak" });
    const unstarted = ch({ strength: "not_started" });
    const strong = ch({ strength: "strong" });
    expect(compareForStudy(weak, strong, T)).toBeLessThan(0);
    expect(compareForStudy(unstarted, strong, T)).toBeLessThan(0);
    // weak and unstarted are the same tier -> tie (0)
    expect(compareForStudy(weak, unstarted, T)).toBe(0);
  });

  it("puts higher marks weightage first", () => {
    const high = ch({ marks_weightage: 25 });
    const low = ch({ marks_weightage: 10 });
    expect(compareForStudy(high, low, T)).toBeLessThan(0);
  });

  it("sorts chapters with no marks weightage last (empty marks)", () => {
    const withMarks = ch({ marks_weightage: 5 });
    const noMarks = ch({ marks_weightage: null });
    expect(compareForStudy(withMarks, noMarks, T)).toBeLessThan(0);
    expect(compareForStudy(noMarks, withMarks, T)).toBeGreaterThan(0);
    expect(compareForStudy(noMarks, ch({ marks_weightage: null }), T)).toBe(0);
  });
});

describe("nextExamDate", () => {
  const from = new Date("2026-01-15T12:00:00");

  it("is null when no subject has a (future) exam date", () => {
    expect(nextExamDate([{ exam_date: null }, { exam_date: null }], from)).toBeNull();
    // only a past date -> nothing upcoming
    expect(nextExamDate([{ exam_date: "2026-01-01" }], from)).toBeNull();
  });

  it("picks the soonest upcoming exam, ignoring past dates (empty exam dates)", () => {
    const subjects = [
      { exam_date: "2026-03-01" },
      { exam_date: "2026-02-01" },
      { exam_date: null },
      { exam_date: "2026-02-15" },
    ];
    expect(nextExamDate(subjects, from)).toBe("2026-02-01");
  });
});