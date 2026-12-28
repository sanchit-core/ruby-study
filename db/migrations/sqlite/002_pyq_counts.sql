-- Store the raw PYQ counts the student enters; `pyq_score` is the derived
-- percentage = (pyq_correct / pyq_total) * 100 (computed in the app, null when
-- total is 0/empty). Applied after 001_init. tauri-plugin-sql runs each
-- migration once (version-tracked), so the ALTERs here run a single time.

ALTER TABLE chapters ADD COLUMN pyq_correct INTEGER;
ALTER TABLE chapters ADD COLUMN pyq_total INTEGER;
