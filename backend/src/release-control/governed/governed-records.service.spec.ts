/** GR-01/GR-03: races, store failures and reading past one page. */
import { randomUUID } from 'crypto';
import {
  declaredResponseKeys,
  projectResponse,
  undeclaredResponseKeys,
} from '../../common/validation/response-projection';
import { GovernedPageDto, GovernedViewDto } from './governed.responses';
import { GovernedRecords } from './governed-records.service';
import { inForceUnder } from './governed.stores';
import {
  asPrisma,
  governedMemory,
} from './testing/governed-memory.spec-helper';

function setup() {
  const db = governedMemory({});
  const prisma = asPrisma(db);
  return { db, prisma, records: new GovernedRecords(prisma) };
}

const draft = (records: GovernedRecords, recordKey = 'k') =>
  records.draft({
    scope: 'platform',
    family: 'webhook_retention',
    recordKey,
    content: {
      outboxRetentionDays: 1,
      historyRetentionDays: 2,
      decisionRef: 'd',
    },
    actorId: 'drafter',
    intentId: randomUUID(),
  });

const publish = (records: GovernedRecords, draftId: string) =>
  records.publish({
    scope: 'platform',
    family: 'webhook_retention',
    draftId,
    actorId: 'approver',
    intentId: randomUUID(),
  });

describe('GR-01 races and failures', () => {
  it('two drafts of one version: one wins, one is told the record moved', async () => {
    const s = setup();
    const results = await Promise.allSettled([
      draft(s.records),
      draft(s.records),
    ]);
    expect(results.map((r) => r.status)).toEqual(['fulfilled', 'rejected']);
    expect((results[1] as PromiseRejectedResult).reason).toMatchObject({
      response: { code: 'GOVERNED_VERSION_CONFLICT' },
    });
  });

  it('two publications of one draft: one publication', async () => {
    const s = setup();
    const { id } = await draft(s.records);
    const results = await Promise.allSettled([
      publish(s.records, id),
      publish(s.records, id),
    ]);
    expect(results.map((r) => r.status)).toEqual(['fulfilled', 'rejected']);
    expect(s.db.platform_record_publications.rows).toHaveLength(1);
  });

  it('reads the version in force only after taking the record lock', async () => {
    const s = setup();
    const { id } = await draft(s.records);
    const names: unknown[] = [];
    // What the lock waited for: a newer version published by someone else.
    s.db.$executeRaw = async (_sql: unknown, name: unknown) => {
      names.push(name);
      const newer = await s.db.platform_record_drafts.create({
        data: {
          family: 'webhook_retention',
          record_key: 'k',
          version: 2,
          webhook_retention: {
            create: {
              outbox_retention_days: 1,
              history_retention_days: 2,
              decision_ref: 'd',
            },
          },
        },
      });
      await s.db.platform_record_publications.create({
        data: { draft_id: newer.id, intent_id: randomUUID() },
      });
      return 0;
    };
    await expect(publish(s.records, id)).rejects.toMatchObject({
      response: { code: 'GOVERNED_VERSION_STALE' },
    });
    expect(names).toEqual(['platform|webhook_retention|k']);
  });

  it('a store failure is passed on, never reported as a conflict', async () => {
    const s = setup();
    const { id } = await draft(s.records);
    const down = () => Promise.reject(new Error('store down'));
    s.db.platform_record_drafts.create = down;
    s.db.platform_record_publications.create = down;
    await expect(draft(s.records, 'other')).rejects.toThrow('store down');
    await expect(publish(s.records, id)).rejects.toThrow('store down');
  });
});

describe('GR-10 response projection', () => {
  it('declares exactly the keys a view and a page carry', async () => {
    const s = setup();
    const view = await draft(s.records);
    const page = await s.records.list('platform', 'webhook_retention', {});
    expect(declaredResponseKeys(GovernedViewDto)).toEqual(Object.keys(view));
    expect(undeclaredResponseKeys(GovernedPageDto, page)).toEqual([]);
    expect(projectResponse(GovernedPageDto, page)).toEqual(page);
  });
});

describe('GR-04 reading past one page', () => {
  it('returns every key in force', async () => {
    const s = setup();
    for (let i = 0; i < 501; i += 1) {
      const id = randomUUID();
      s.db.platform_record_drafts.rows.push({
        id,
        family: 'webhook_retention',
        record_key: `p|${String(i).padStart(4, '0')}`,
        version: 1,
        webhook_retention: {
          outbox_retention_days: 1,
          history_retention_days: 2,
          decision_ref: 'd',
        },
      });
      s.db.platform_record_publications.rows.push({
        draft_id: id,
        published_at: new Date(0),
      });
    }
    const rows = await inForceUnder(
      s.prisma,
      'platform',
      'webhook_retention',
      'p|',
      new Date(),
    );
    expect(rows).toHaveLength(501);
  });
});

describe('GR-04 the in-force read has a ceiling', () => {
  it('refuses more keys than the ceiling instead of holding them all', async () => {
    const s = setup();
    // Full pages of new keys, far past the ceiling, then an empty one.
    let pages = 0;
    const findMany = jest.fn(() => {
      pages += 1;
      return Promise.resolve(
        pages > 40
          ? []
          : Array.from({ length: 500 }, (_, i) => ({
              record_key: `p|${pages}|${i}`,
              family: 'webhook_retention',
              webhook_retention: {
                outbox_retention_days: 1,
                history_retention_days: 2,
                decision_ref: 'd',
              },
            })),
      );
    });
    jest
      .spyOn(s.db.platform_record_drafts, 'findMany')
      .mockImplementation(findMany);
    await expect(
      inForceUnder(s.prisma, 'platform', 'webhook_retention', 'p|', new Date()),
    ).rejects.toMatchObject({ code: 'PROVIDER.CALLBACK.UNAVAILABLE' });
    // 10,000 keys are the ceiling; the page that passes it is the last read.
    expect(findMany).toHaveBeenCalledTimes(21);
  });
});
