-- The look each play session was last played in: person, outfit and rope color, as short ids (src/game/look.js).
-- Nullable: rows from before, and records from a page loaded before looks
-- were sent, keep nulls.
--
-- For a database made before these columns (a new one gets them from
-- play.sql). Apply this BEFORE deploying the Worker that
-- writes them: the Worker running now names its columns and leaves these
-- null, while the new Worker's inserts fail on a database without them.
-- Run it once; a second run fails on the duplicate columns and changes
-- nothing.
ALTER TABLE play_sessions ADD COLUMN person TEXT;
ALTER TABLE play_sessions ADD COLUMN outfit TEXT;
ALTER TABLE play_sessions ADD COLUMN rope TEXT;
