// Row shapes matching db/migrations/sqlite/001_init.sql (snake_case = column names).

export type Strength = "strong" | "weak" | "not_started";

export interface Subject {
  id: string;
  user_id: string | null;
  name: string;
  exam_date: string | null;
  updated_at: string;
  deleted: number;
  dirty: number;
}

export interface Chapter {
  id: string;
  user_id: string | null;
  subject_id: string;
  name: string;
  marks_weightage: number | null;
  strength: Strength | null;
  one_shot_done: number;
  notes_done: number;
  pyq_score: number | null;
  pyq_correct: number | null;
  pyq_total: number | null;
  last_revised: string | null;
  sort_order: number;
  updated_at: string;
  deleted: number;
  dirty: number;
}

export interface ErrorRow {
  id: string;
  user_id: string | null;
  chapter_id: string | null;
  question: string | null;
  why_wrong: string | null;
  correct_method: string | null;
  correct_method_image: string | null;
  updated_at: string;
  deleted: number;
  dirty: number;
}
