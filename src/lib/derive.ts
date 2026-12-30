// Pure derivation logic — Ruby-Study's study rules with no I/O and no
// Tauri/Neon imports, so it is unit-testable in isolation (like syncConvert.ts).
// These encode the durable rules from PRODUCT.md:
//   - "Ticked"/complete is derived, never stored.
//   - PYQ % is derived from the student's correct/total inputs.
//   - Today's order: not-ticked first, then weak/unstarted, then higher marks.
// The target score comes from the student's Settings — never hardcoded here.

import type { Chapter } from "./types";

/**
 * PYQ % derived from the raw counts: (correct / total) * 100.
 * Null when total is 0/null or correct is null (avoids divide-by-zero; the
 * chapter then stays unticked).
 */
export function pyqPercent(
  correct: number | null,
  total: number | null,
): number | null {
  if (correct === null || total === null || total <= 0) return null;
  return (correct / total) * 100;
}

/**
 * "Ticked"/complete is derived, never stored: one-shot done AND notes done AND
 * PYQ score at or above the target. All three must hold.
 */
export function isTicked(
  ch: Pick<Chapter, "one_shot_done" | "notes_done" | "pyq_score">,
  target: number,
): boolean {
  return (
    ch.one_shot_done === 1 &&
    ch.notes_done === 1 &&
    ch.pyq_score !== null &&
    ch.pyq_score >= target
  );
}

/**
 * Whole calendar days from `from` (default: now) until `dateIso`. Null when
 * there is no (valid) date; negative when the date is in the past. A
 * YYYY-MM-DD string is parsed as a LOCAL calendar date so the result never
 * drifts by a day across timezones.
 */
export function daysUntil(
  dateIso: string | null,
  from: Date = new Date(),
): number | null {
  if (!dateIso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateIso);
  let y: number;
  let mo: number;
  let d: number;
  if (m) {
    y = Number(m[1]);
    mo = Number(m[2]) - 1;
    d = Number(m[3]);
  } else {
    const parsed = new Date(dateIso);
    if (Number.isNaN(parsed.getTime())) return null;
    y = parsed.getFullYear();
    mo = parsed.getMonth();
    d = parsed.getDate();
  }
  const startOfFrom = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const startOfTarget = new Date(y, mo, d);
  return Math.round((startOfTarget.getTime() - startOfFrom.getTime()) / 86_400_000);
}

// A chapter counts as "weak or unstarted" for Today's ordering. strength is
// "strong" | "weak" | "not_started" | null; anything not "strong" is weaker.
function isWeakOrUnstarted(ch: Chapter): boolean {
  return ch.strength !== "strong";
}

/**
 * Comparator for Today's "what to study next" order (PRODUCT.md):
 * not-ticked first, then weak/unstarted, then higher marks weightage.
 * Returns < 0 when `a` should be studied before `b`.
 */
export function compareForStudy(
  a: Chapter,
  b: Chapter,
  target: number,
): number {
  // 1. Not-ticked before ticked.
  const aTicked = isTicked(a, target) ? 1 : 0;
  const bTicked = isTicked(b, target) ? 1 : 0;
  if (aTicked !== bTicked) return aTicked - bTicked;

  // 2. Weak/unstarted before strong.
  const aWeak = isWeakOrUnstarted(a) ? 0 : 1;
  const bWeak = isWeakOrUnstarted(b) ? 0 : 1;
  if (aWeak !== bWeak) return aWeak - bWeak;

  // 3. Higher marks weightage first; no weightage sorts last.
  if (a.marks_weightage === null && b.marks_weightage === null) return 0;
  if (a.marks_weightage === null) return 1;
  if (b.marks_weightage === null) return -1;
  return b.marks_weightage - a.marks_weightage;
}

/**
 * The soonest upcoming exam date across subjects (for Today's "days left").
 * Past dates are ignored. Null when no subject has a future exam date.
 */
export function nextExamDate(
  subjects: { exam_date: string | null }[],
  from: Date = new Date(),
): string | null {
  let best: string | null = null;
  let bestDays = Number.POSITIVE_INFINITY;
  for (const s of subjects) {
    const days = daysUntil(s.exam_date, from);
    if (days !== null && days >= 0 && days < bestDays) {
      bestDays = days;
      best = s.exam_date;
    }
  }
  return best;
}