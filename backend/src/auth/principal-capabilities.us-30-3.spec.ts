import { issueHarness } from './principal-capabilities.issue.spec-helper';
import {
  ADMIN,
  MemoryGrantStore,
  SCHOOL_A,
  SCHOOL_B,
  T1,
  TEACHER,
  adminGrant,
  liveFor,
} from './principal-capabilities.spec-helper';

/** US-30.3 (SC-001): 0 active grants for each refused case and exactly 1 for the valid case. */
describe('US-30.3 issue a grant no wider than the delegation authority', () => {
  const refused: [
    string,
    (h: ReturnType<typeof issueHarness>) => Promise<unknown>,
  ][] = [
    ['self-escalation', (h) => h.issue({ principal_id: ADMIN })],
    ['sibling school', (h) => h.issue({ organization_id: SCHOOL_B })],
    [
      'beyond ceiling',
      (h) => h.issue({ operations: ['access.tenant_grant.issue'] }),
    ],
    [
      'stale grantor',
      (h) => h.issue({ grantor_authority_stamp: 'f'.repeat(64) }),
    ],
    [
      'impersonation',
      (h) =>
        h.issue(
          {},
          {
            tenantId: T1,
            principalId: ADMIN,
            impersonated: true,
            mfaVerified: true,
          },
        ),
    ],
  ];

  it.each(refused)(
    '%s leaves zero active grants for the target',
    async (_name, attempt) => {
      const store = new MemoryGrantStore([
        adminGrant({ organization_id: SCHOOL_A }),
      ]);
      await expect(attempt(issueHarness(store))).rejects.toBeDefined();
      expect(liveFor(store, TEACHER, new Date())).toHaveLength(0);
    },
  );

  it('the valid case leaves exactly one grant even when notification fails', async () => {
    const store = new MemoryGrantStore([adminGrant()]);
    const result = await issueHarness(
      store,
      jest.fn().mockRejectedValue(new Error('down')),
    ).issue();
    expect(liveFor(store, TEACHER, new Date())).toHaveLength(1);
    expect(result.delivery?.state).toBe('FAILED');
  });
});
