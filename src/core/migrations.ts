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
   CREATE INDEX words_by_text ON words (text_id)`
]

export function migrate(db: DatabaseSync): void {
  const { user_version } = db.prepare('PRAGMA user_version').get() as { user_version: number }
  for (let version = user_version; version < migrations.length; version++) {
    db.exec(`BEGIN; ${migrations[version]}; PRAGMA user_version = ${version + 1}; COMMIT`)
  }
}
