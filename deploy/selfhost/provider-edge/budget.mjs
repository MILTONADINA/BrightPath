// INV-SEC-241: one persistent, bounded writer; no email, address or credential in state/logs.
import { createHmac, randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

export function openBudget(path) {
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;
    CREATE TABLE IF NOT EXISTS salt (id INTEGER PRIMARY KEY CHECK(id=1), value BLOB NOT NULL);
    CREATE TABLE IF NOT EXISTS budget (id TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL);`);
  db.prepare('INSERT OR IGNORE INTO salt VALUES (1, ?)').run(randomBytes(32));
  const salt = db.prepare('SELECT value FROM salt WHERE id=1').get().value;
  const digest = (scope, value) => createHmac('sha256', salt).update(`${scope}\0${value}`).digest('hex');
  const clean = db.prepare('DELETE FROM budget WHERE expires <= ?');
  const count = db.prepare('SELECT count(*) AS n FROM budget');
  const increment = db.prepare(`INSERT INTO budget VALUES (?, 1, ?)
    ON CONFLICT(id) DO UPDATE SET count=count+1 RETURNING count`);
  return {
    admit(scopes) {
      const now = Date.now();
      db.exec('BEGIN IMMEDIATE');
      try {
        clean.run(now);
        // Refuse overload; never evict an active failure budget to make space.
        let allowed = count.get().n < 10000;
        if (allowed) {
          for (const [scope, value, limit, seconds] of scopes) {
            const row = increment.get(digest(scope, value), now + seconds * 1000);
            if (row.count > limit) allowed = false;
          }
        }
        db.exec('COMMIT');
        return allowed;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
}
