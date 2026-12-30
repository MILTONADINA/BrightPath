import { PrismaService } from '../prisma/prisma.service';
import {
  RESTORED_VERSION_LOOKUP_CAP,
  restoredVersionContents,
} from './message-restored-version.helper';

const TENANT = 'tenant-1';
const T0 = new Date('2026-01-01T00:00:00.000Z');
const day = (n: number) => new Date(T0.getTime() + n * 86_400_000);

/** Canned delegate answers; the helper's own logic decides what to project. */
function db(answers: {
  reports?: unknown[];
  remedies?: unknown[];
  versions?: unknown[];
}) {
  const reports = jest.fn().mockResolvedValue(answers.reports ?? []);
  const remedies = jest.fn().mockResolvedValue(answers.remedies ?? []);
  const versions = jest.fn().mockResolvedValue(answers.versions ?? []);
  const prisma = Object.assign(Object.create(PrismaService.prototype), {
    comm_message_reports: { findMany: reports },
    comm_moderation_remedies: { findMany: remedies },
    conversation_message_versions: { findMany: versions },
  });
  return { prisma, reports, remedies, versions };
}

describe('restoredVersionContents', () => {
  it('answers an empty projection without any lookup when no message is named', async () => {
    const t = db({});

    await expect(
      restoredVersionContents(t.prisma, TENANT, []),
    ).resolves.toEqual({ contents: new Map(), complete: true });
    expect(t.reports).not.toHaveBeenCalled();
  });

  it('withholds the whole page when more messages are named than the lookup cap', async () => {
    const t = db({});
    const ids = Array.from(
      { length: RESTORED_VERSION_LOOKUP_CAP + 1 },
      (_, i) => `m-${i}`,
    );

    const result = await restoredVersionContents(t.prisma, TENANT, ids);

    expect(result.complete).toBe(false);
    expect(result.contents.size).toBe(0);
    expect(t.reports).not.toHaveBeenCalled();
  });

  it('answers an empty projection when no message was ever reported', async () => {
    const t = db({ reports: [] });

    await expect(
      restoredVersionContents(t.prisma, TENANT, ['m1']),
    ).resolves.toEqual({ contents: new Map(), complete: true });
    expect(t.remedies).not.toHaveBeenCalled();
  });

  it('withholds the page when the report lookup overflows the cap', async () => {
    const reports = Array.from(
      { length: RESTORED_VERSION_LOOKUP_CAP + 1 },
      (_, i) => ({ id: `r-${i}`, message_id: 'm1' }),
    );
    const t = db({ reports });

    await expect(
      restoredVersionContents(t.prisma, TENANT, ['m1']),
    ).resolves.toEqual({ contents: new Map(), complete: false });
    expect(t.remedies).not.toHaveBeenCalled();
  });

  it('withholds the page when the restored-remedy lookup overflows the cap', async () => {
    const remedies = Array.from(
      { length: RESTORED_VERSION_LOOKUP_CAP + 1 },
      (_, i) => ({ report_id: 'r1', target_ref: `v-${i}`, checked_at: T0 }),
    );
    const t = db({
      reports: [{ id: 'r1', message_id: 'm1' }],
      remedies,
    });

    await expect(
      restoredVersionContents(t.prisma, TENANT, ['m1']),
    ).resolves.toEqual({ contents: new Map(), complete: false });
    expect(t.versions).not.toHaveBeenCalled();
  });

  it('asks only for restored version remedies of the reported cases, newest first', async () => {
    const t = db({
      reports: [{ id: 'r1', message_id: 'm1' }],
      remedies: [],
    });

    await restoredVersionContents(t.prisma, TENANT, ['m1']);

    expect(t.remedies).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          report_id: { in: ['r1'] },
          remedy_kind: 'message_version',
          result: 'restored',
        }),
        orderBy: [{ checked_at: 'desc' }, { id: 'desc' }],
      }),
    );
  });

  it('answers an empty projection when no restoration was recorded', async () => {
    const t = db({
      reports: [{ id: 'r1', message_id: 'm1' }],
      remedies: [],
    });

    await expect(
      restoredVersionContents(t.prisma, TENANT, ['m1']),
    ).resolves.toEqual({ contents: new Map(), complete: true });
    expect(t.versions).not.toHaveBeenCalled();
  });

  it('projects the newest restored version and skips remedies for unknown reports', async () => {
    const t = db({
      reports: [{ id: 'r1', message_id: 'm1' }],
      remedies: [
        { report_id: 'r1', target_ref: 'v2', checked_at: day(2) },
        { report_id: 'r1', target_ref: 'v1', checked_at: day(1) },
        { report_id: 'r-unknown', target_ref: 'v9', checked_at: day(3) },
      ],
      versions: [
        {
          id: 'v1',
          message_id: 'm1',
          content_sanitized: 'older',
          created_at: day(0),
        },
        {
          id: 'v2',
          message_id: 'm1',
          content_sanitized: 'restored body',
          created_at: day(0),
        },
      ],
    });

    const result = await restoredVersionContents(t.prisma, TENANT, ['m1']);

    expect(result.complete).toBe(true);
    expect(result.contents.get('m1')).toBe('restored body');
  });

  it('keeps the live row when a version was appended after the restoration', async () => {
    const t = db({
      reports: [{ id: 'r1', message_id: 'm1' }],
      remedies: [{ report_id: 'r1', target_ref: 'v2', checked_at: day(1) }],
      versions: [
        {
          id: 'v2',
          message_id: 'm1',
          content_sanitized: 'restored body',
          created_at: day(0),
        },
        {
          id: 'v3',
          message_id: 'm1',
          content_sanitized: 'later edit',
          created_at: day(2),
        },
      ],
    });

    const result = await restoredVersionContents(t.prisma, TENANT, ['m1']);

    expect(result.complete).toBe(true);
    expect(result.contents.has('m1')).toBe(false);
  });

  it('projects nothing when the restored version is no longer stored', async () => {
    const t = db({
      reports: [{ id: 'r1', message_id: 'm1' }],
      remedies: [{ report_id: 'r1', target_ref: 'v-gone', checked_at: day(1) }],
      versions: [
        {
          id: 'v-other',
          message_id: 'm1',
          content_sanitized: 'other',
          created_at: day(0),
        },
      ],
    });

    const result = await restoredVersionContents(t.prisma, TENANT, ['m1']);

    expect(result.complete).toBe(true);
    expect(result.contents.size).toBe(0);
  });

  it('withholds the page when the version lookup overflows the cap', async () => {
    const versions = Array.from(
      { length: RESTORED_VERSION_LOOKUP_CAP + 1 },
      (_, i) => ({
        id: `v-${i}`,
        message_id: 'm1',
        content_sanitized: 'x',
        created_at: day(0),
      }),
    );
    const t = db({
      reports: [{ id: 'r1', message_id: 'm1' }],
      remedies: [{ report_id: 'r1', target_ref: 'v-0', checked_at: day(1) }],
      versions,
    });

    await expect(
      restoredVersionContents(t.prisma, TENANT, ['m1']),
    ).resolves.toEqual({ contents: new Map(), complete: false });
  });
});
