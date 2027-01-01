import { recordFoundingClassification } from './organization-institution-founding.helper';

const school = { tenantId: 't', organizationId: 'o', userId: 'u' };

function transaction() {
  const create = jest.fn().mockResolvedValue({
    id: 'row',
    source: 'school founding',
  });
  const tx = {
    institution_taxonomy_versions: { create },
    audit_logs: { create: jest.fn() },
  };
  return { tx: tx as never, create };
}

describe('IS-AC8 founding classification', () => {
  it.each([
    ['kindergarten', 'PRE_PRIMARY'],
    ['primary', 'PRIMARY'],
    ['secondary', 'SECONDARY'],
    ['college', 'COLLEGE'],
    ['university', 'UNIVERSITY'],
    ['vocational', 'TVET'],
  ])('records %s as %s', async (schoolType, institutionType) => {
    const { tx, create } = transaction();
    await recordFoundingClassification(tx, { ...school, schoolType });
    expect(create.mock.calls[0][0].data).toMatchObject({
      version_no: 1,
      institution_type: institutionType,
      source: 'school founding',
    });
  });

  it.each(['tertiary', 'middle', 'postgraduate', 'k12', 'other', '__proto__'])(
    'records nothing for %s',
    async (schoolType) => {
      const { tx, create } = transaction();
      await recordFoundingClassification(tx, { ...school, schoolType });
      expect(create).not.toHaveBeenCalled();
    },
  );
});
