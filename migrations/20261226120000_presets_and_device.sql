-- A user's own presets. Settings are JSON, checked by shared/settings.ts.
CREATE TABLE presets (
  id INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL COLLATE NOCASE,
  note TEXT NOT NULL DEFAULT '',
  settings TEXT NOT NULL CHECK (json_valid(settings)),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  UNIQUE (user_id, name)
) STRICT;

-- What a user's device is set to, shared by their pages and agents. There is no "playing":
-- only a person at the page can start sound.
CREATE TABLE device (
  user_id TEXT PRIMARY KEY,
  settings TEXT NOT NULL CHECK (json_valid(settings)),
  revision INTEGER NOT NULL DEFAULT 0,
  stops INTEGER NOT NULL DEFAULT 0
) STRICT;
