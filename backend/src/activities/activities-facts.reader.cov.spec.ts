import { ActivityFactsReader } from './activities-facts.reader';
import { CustodyRights } from '../guardians/dto/link-guardian.dto';

const scope = { tenantId: 't1', organizationId: 'o1' } as never;

function reader(prisma: Record<string, unknown>) {
  return new ActivityFactsReader(prisma as never);
}

describe('ActivityFactsReader', () => {
  it('learnerExistsInLeaf is tenant and leaf scoped', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce({ id: 's' })
      .mockResolvedValueOnce(null);
    const r = reader({ students: { findFirst } });
    await expect(r.learnerExistsInLeaf(scope, 's')).resolves.toBe(true);
    await expect(r.learnerExistsInLeaf(scope, 's')).resolves.toBe(false);
    expect(findFirst.mock.calls[0][0].where).toEqual({
      id: 's',
      tenant_id: 't1',
      organization_id: 'o1',
    });
  });

  it('learnerEligibleInLeaf requires an active, undeleted learner', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce({ id: 's' })
      .mockResolvedValueOnce(null);
    const r = reader({ students: { findFirst } });
    await expect(r.learnerEligibleInLeaf(scope, 's')).resolves.toBe(true);
    await expect(r.learnerEligibleInLeaf(scope, 's')).resolves.toBe(false);
    expect(findFirst.mock.calls[0][0].where).toEqual({
      id: 's',
      tenant_id: 't1',
      organization_id: 'o1',
      deleted_at: null,
      current_status: 'active',
    });
  });

  it('readConsent reports MISSING, GRANTED and REVOKED from the latest consent', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'c1', granted: true })
      .mockResolvedValueOnce({ id: 'c2', granted: false });
    const r = reader({ parental_consents: { findFirst } });
    await expect(
      r.readConsent(scope, 's', 'media' as never),
    ).resolves.toMatchObject({ state: 'MISSING', consentRef: null });
    await expect(
      r.readConsent(scope, 's', 'media' as never),
    ).resolves.toMatchObject({ state: 'GRANTED', consentRef: 'c1' });
    await expect(
      r.readConsent(scope, 's', 'media' as never),
    ).resolves.toMatchObject({ state: 'REVOKED', consentRef: 'c2' });
    expect(findFirst.mock.calls[0][0].where).toEqual({
      tenant_id: 't1',
      student_id: 's',
      consent_type: 'media',
    });
    expect(findFirst.mock.calls[0][0].orderBy).toEqual({ created_at: 'desc' });
  });

  it('readCustody resolves only when every link carries a recognised custody value', async () => {
    const recognised = Object.values(CustodyRights)[0];
    const findMany = jest
      .fn()
      .mockResolvedValueOnce([{ id: 'g1', custody_rights: recognised }])
      .mockResolvedValueOnce([
        { id: 'g1', custody_rights: recognised },
        { id: 'g2', custody_rights: null },
      ])
      .mockResolvedValueOnce([{ id: 'g1', custody_rights: 'disputed' }])
      .mockResolvedValueOnce([]);
    const r = reader({ student_guardians: { findMany } });
    await expect(r.readCustody(scope, 's')).resolves.toMatchObject({
      state: 'RESOLVED',
      custodyRef: 'g1',
    });
    await expect(r.readCustody(scope, 's')).resolves.toMatchObject({
      state: 'UNRESOLVED',
      custodyRef: null,
    });
    await expect(r.readCustody(scope, 's')).resolves.toMatchObject({
      state: 'UNRESOLVED',
    });
    await expect(r.readCustody(scope, 's')).resolves.toMatchObject({
      state: 'UNRESOLVED',
      custodyRef: null,
    });
    expect(findMany.mock.calls[0][0]).toMatchObject({
      where: { tenant_id: 't1', student_id: 's' },
      take: 100,
    });
  });

  it('has no media scan source and no configured corrector (fail closed)', async () => {
    const r = reader({});
    await expect(r.readMediaScan()).resolves.toBe('UNKNOWN');
    await expect(r.readConfiguredCorrector()).resolves.toBeNull();
  });
});
