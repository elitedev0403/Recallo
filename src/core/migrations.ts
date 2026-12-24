import type { DatabaseSync } from 'node:sqlite'

/** Append only: users' databases have already run the earlier entries. */
const migrations = [
  `CREATE TABLE texts (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     title TEXT NOT NULL,
     body TEXT NOT NULL,
     added_on TEXT NOT NULL
   ) STRICT`
]

export function migrate(db: DatabaseSync): void {
  const { user_version } = db.prepare('PRAGMA user_version').get() as { user_version: number }
  for (let version = user_version; version < migrations.length; version++) {
    db.exec(`BEGIN; ${migrations[version]}; PRAGMA user_version = ${version + 1}; COMMIT`)
  }
}
