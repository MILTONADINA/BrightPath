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
  const spent = db.prepare('SELECT count FROM budget WHERE id = ?');
  const increment = db.prepare(`INSERT INTO budget VALUES (?, 1, ?)
    ON CONFLICT(id) DO UPDATE SET count=count+1`);
  return {
    admit(scopes) {
      const now = Date.now();
      db.exec('BEGIN IMMEDIATE');
      try {
        clean.run(now);
        const keyed = scopes.map(([scope, value, limit, seconds]) => [digest(scope, value), limit, seconds]);
        // Refuse overload; never evict an active failure budget to make space.
        // INV-SEC-123: decide on every scope before charging any, then charge all or none, so a
        // request refused by its own narrow budget never spends a wider shared one (SEC-122).
        const allowed = count.get().n < 10000 &&
          keyed.every(([id, limit]) => (spent.get(id)?.count ?? 0) < limit);
        if (allowed) for (const [id, , seconds] of keyed) increment.run(id, now + seconds * 1000);
        db.exec('COMMIT');
        return allowed;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
}
