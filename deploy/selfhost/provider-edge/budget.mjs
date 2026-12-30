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
        // INV-SEC-123: decide on every scope before charging any, then charge all or none, so a
        // request refused by its own narrow budget never spends a wider shared one (SEC-122).
        // A scope named twice is charged twice; every charge must fit its limit.
        const charges = new Map();
        for (const [scope, value, limit, seconds] of scopes) {
          const id = digest(scope, value);
          const prior = charges.get(id);
          charges.set(id, { times: (prior?.times ?? 0) + 1, limit: Math.min(prior?.limit ?? limit, limit), seconds });
        }
        let added = 0;
        let fits = true;
        for (const [id, charge] of charges) {
          const row = spent.get(id);
          if (!row) added += 1;
          if ((row?.count ?? 0) + charge.times > charge.limit) fits = false;
        }
        // Refuse overload, counting the rows this request would add; never evict an active budget.
        const allowed = fits && count.get().n + added <= 10000;
        if (allowed) {
          for (const [id, charge] of charges)
            for (let i = 0; i < charge.times; i += 1) increment.run(id, now + charge.seconds * 1000);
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
