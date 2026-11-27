import { ensureAcceptedInviteeMirror } from './identity-invitation-accept-user-mirror.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const SUBJECT = '33333333-3333-4333-8333-333333333333';

type Where = { id?: string; tenant_id?: string };

function tx(opts: {
  mirror?: { tenant_id: string | null } | null;
  profile?: {
    email: string | null;
    full_name: string | null;
    phone: string | null;
  } | null;
  conflict?: boolean;
}) {
  // Models the table: the stored row is returned only when every predicate in
  // `where` holds, and an existing primary key makes the insert a no-op.
  const read = jest.fn(async ({ where }: { where: Where }) => {
    const row = opts.mirror;
    if (!row || where.id !== SUBJECT) return null;
    if ('tenant_id' in where && where.tenant_id !== row.tenant_id) return null;
    return { id: SUBJECT, tenant_id: row.tenant_id };
  });
  return {
    public_users: {
      findUnique: read,
      findFirst: read,
      createMany: jest
        .fn()
        .mockResolvedValue({ count: opts.conflict || opts.mirror ? 0 : 1 }),
    },
    profiles: { findFirst: jest.fn().mockResolvedValue(opts.profile ?? null) },
  };
}

describe('BP-INVITATION-ACCEPT-001 US-21.3 accepted invitee public.users mirror', () => {
  it('creates the mirror from the invitee profile in the invitation tenant', async () => {
    const t = tx({
      profile: {
        email: ' New.Admin@Example.test ',
        full_name: 'Ama  Kofi Mensah',
        phone: null,
      },
    });
    await expect(
      ensureAcceptedInviteeMirror(t as never, SUBJECT, TENANT),
    ).resolves.toBe(SUBJECT);
    expect(t.profiles.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: SUBJECT, tenant_id: TENANT } }),
    );
    expect(t.public_users.createMany).toHaveBeenCalledWith({
      skipDuplicates: true,
      data: {
        id: SUBJECT,
        tenant_id: TENANT,
        email: 'new.admin@example.test',
        phone: null,
        first_name: 'Ama',
        last_name: 'Kofi Mensah',
      },
    });
  });

  it('leaves names empty rather than inventing them when the profile has none', async () => {
    const t = tx({
      profile: { email: 'a@example.test', full_name: null, phone: null },
    });
    await ensureAcceptedInviteeMirror(t as never, SUBJECT, TENANT);
    expect(t.public_users.createMany).toHaveBeenCalledWith({
      skipDuplicates: true,
      data: expect.objectContaining({ first_name: '', last_name: '' }),
    });
  });

  it('reuses an existing mirror in the same tenant untouched', async () => {
    const t = tx({ mirror: { tenant_id: TENANT } });
    await expect(
      ensureAcceptedInviteeMirror(t as never, SUBJECT, TENANT),
    ).resolves.toBe(SUBJECT);
    expect(t.public_users.createMany).not.toHaveBeenCalled();
  });

  it('never rehomes a mirror held by another tenant (null actor)', async () => {
    const t = tx({
      mirror: { tenant_id: OTHER },
      profile: { email: 'a@example.test', full_name: 'A B', phone: null },
    });
    await expect(
      ensureAcceptedInviteeMirror(t as never, SUBJECT, TENANT),
    ).resolves.toBeNull();
    // The only write is the conflict-tolerant insert: ON CONFLICT DO NOTHING
    // leaves the other tenant's row untouched, so nothing is rehomed.
    expect(t.public_users.createMany).toHaveBeenCalledTimes(1);
    expect(t.public_users.createMany).toHaveBeenCalledWith(
      expect.objectContaining({ skipDuplicates: true }),
    );
  });

  it('never reads a public.users row outside the invitation tenant (service_role bypasses RLS)', async () => {
    const t = tx({
      mirror: { tenant_id: OTHER },
      profile: { email: 'a@example.test', full_name: 'A B', phone: null },
    });
    await ensureAcceptedInviteeMirror(t as never, SUBJECT, TENANT);
    const reads = [
      ...t.public_users.findUnique.mock.calls,
      ...t.public_users.findFirst.mock.calls,
    ];
    expect(reads.length).toBeGreaterThan(0);
    for (const [args] of reads) {
      expect(args.where).toEqual({ id: SUBJECT, tenant_id: TENANT });
    }
  });

  it('never merges with another identity that already holds the e-mail (null actor)', async () => {
    const t = tx({
      profile: { email: 'a@example.test', full_name: 'A B', phone: null },
      conflict: true,
    });
    await expect(
      ensureAcceptedInviteeMirror(t as never, SUBJECT, TENANT),
    ).resolves.toBeNull();
  });

  it('writes nothing when the profile is outside the tenant or has no e-mail', async () => {
    for (const profile of [
      null,
      { email: null, full_name: 'A', phone: null },
    ]) {
      const t = tx({ profile });
      await expect(
        ensureAcceptedInviteeMirror(t as never, SUBJECT, TENANT),
      ).resolves.toBeNull();
      expect(t.public_users.createMany).not.toHaveBeenCalled();
    }
  });
});
