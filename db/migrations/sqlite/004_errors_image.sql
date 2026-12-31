-- Correct-method photos for logged errors. Stored inline as a compressed
-- JPEG data URL (text), so it rides the existing text-column sync with no
-- blob/bytea conversion and works offline. Applied after 003_sort_order;
-- tauri-plugin-sql runs each migration once (version-tracked).

ALTER TABLE errors ADD COLUMN correct_method_image TEXT;