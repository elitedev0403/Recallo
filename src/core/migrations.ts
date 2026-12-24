import type { DatabaseSync } from 'node:sqlite'

/** Append only: users' databases have already run the earlier entries. */
const migrations = [
  `CREATE TABLE texts (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     title TEXT NOT NULL,
     body TEXT NOT NULL,
     added_on TEXT NOT NULL
   ) STRICT`,
  // Only a Text Word has a sentence, which it keeps when its Text is deleted.
  `CREATE TABLE words (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     written TEXT NOT NULL,
     added_on TEXT NOT NULL,
     added_at INTEGER NOT NULL,
     text_id INTEGER REFERENCES texts (id) ON DELETE SET NULL,
     start_at INTEGER,
     end_at INTEGER,
     sentence TEXT
   ) STRICT;
   CREATE INDEX words_by_text ON words (text_id)`,
  `ALTER TABLE words ADD COLUMN last_opened_at INTEGER;
   ALTER TABLE words ADD COLUMN status TEXT NOT NULL DEFAULT 'waiting';
   ALTER TABLE words ADD COLUMN edited INTEGER NOT NULL DEFAULT 0;
   CREATE TABLE meanings (
     id INTEGER PRIMARY KEY,
     word_id INTEGER NOT NULL REFERENCES words (id) ON DELETE CASCADE,
     korean TEXT NOT NULL
   ) STRICT;
   CREATE INDEX meanings_by_word ON meanings (word_id);
   CREATE TABLE examples (
     id INTEGER PRIMARY KEY,
     meaning_id INTEGER NOT NULL REFERENCES meanings (id) ON DELETE CASCADE,
     sentence TEXT NOT NULL
   ) STRICT;
   CREATE INDEX examples_by_meaning ON examples (meaning_id);
   CREATE TABLE chunks (
     id INTEGER PRIMARY KEY,
     word_id INTEGER NOT NULL REFERENCES words (id) ON DELETE CASCADE,
     chunk TEXT NOT NULL
   ) STRICT;
   CREATE INDEX chunks_by_word ON chunks (word_id)`,
  `CREATE TABLE settings (name TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT`
]

export function migrate(db: DatabaseSync): void {
  const { user_version } = db.prepare('PRAGMA user_version').get() as { user_version: number }
  for (let version = user_version; version < migrations.length; version++) {
    db.exec(`BEGIN; ${migrations[version]}; PRAGMA user_version = ${version + 1}; COMMIT`)
  }
}
