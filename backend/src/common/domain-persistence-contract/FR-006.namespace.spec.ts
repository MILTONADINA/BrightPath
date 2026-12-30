// FR-006 / BP-BLUEPRINT-0036-AC-001: a provider reference reused in another
// merchant account and a learner id reused in another school stay valid
// independent namespaces, while wrong-scope foreign links are rejected.
import {
  checkScopedLink,
  learnerIdNamespaceKey,
  namespacesCollide,
  providerReferenceNamespaceKey,
  reviewNamespaceUniques,
} from './namespace.helper';
import { parsePrismaModels } from './prisma-schema-parser.helper';

const TENANT_A = 'tenant-a';
const TENANT_B = 'tenant-b';

describe('FR-006 authority namespaces', () => {
  it('BP-BLUEPRINT-0036-AC-001: the same provider reference in two merchant accounts does not collide', () => {
    const first = providerReferenceNamespaceKey(
      { tenantId: TENANT_A, merchantAccountId: 'merchant-1' },
      'PSP-REF-42',
    );
    const second = providerReferenceNamespaceKey(
      { tenantId: TENANT_A, merchantAccountId: 'merchant-2' },
      'PSP-REF-42',
    );
    const again = providerReferenceNamespaceKey(
      { tenantId: TENANT_A, merchantAccountId: 'merchant-1' },
      'PSP-REF-42',
    );
    expect(namespacesCollide(first, second)).toBe(false);
    expect(namespacesCollide(first, again)).toBe(true);
  });

  it('BP-BLUEPRINT-0036-AC-001: the same learner number in two schools of one tenant does not collide', () => {
    const s2 = learnerIdNamespaceKey(
      { tenantId: TENANT_B, organizationId: 'school-2' },
      'ADM-001',
    );
    const s3 = learnerIdNamespaceKey(
      { tenantId: TENANT_B, organizationId: 'school-3' },
      'ADM-001',
    );
    expect(namespacesCollide(s2, s3)).toBe(false);
    expect(
      namespacesCollide(
        s2,
        learnerIdNamespaceKey(
          { tenantId: TENANT_B, organizationId: 'school-2' },
          'ADM-001',
        ),
      ),
    ).toBe(true);
  });

  it('refuses an incomplete namespace instead of widening it', () => {
    expect(() =>
      providerReferenceNamespaceKey(
        { tenantId: TENANT_A, merchantAccountId: '' },
        'REF',
      ),
    ).toThrow('namespace scope must be complete');
    expect(() =>
      learnerIdNamespaceKey(
        { tenantId: '', organizationId: 'school-2' },
        'ADM-001',
      ),
    ).toThrow('namespace scope must be complete');
    expect(() =>
      providerReferenceNamespaceKey(
        { tenantId: TENANT_A, merchantAccountId: 'm' },
        '',
      ),
    ).toThrow('provider reference must be present');
    expect(() =>
      learnerIdNamespaceKey(
        { tenantId: TENANT_A, organizationId: 'school-2' },
        '',
      ),
    ).toThrow('learner id must be present');
  });

  it('BP-BLUEPRINT-0036-AC-001: rejects wrong-scope foreign links with a named reason', () => {
    const s2 = { tenantId: TENANT_B, organizationId: 'school-2' };
    const s3 = { tenantId: TENANT_B, organizationId: 'school-3' };
    expect(checkScopedLink(s2, s2, true)).toEqual({ ok: true });
    expect(checkScopedLink(s2, s3, true)).toEqual({
      ok: false,
      reason: 'WRONG_SCHOOL_LINK',
    });
    expect(
      checkScopedLink(
        s2,
        { tenantId: TENANT_A, organizationId: 'school-1' },
        true,
      ),
    ).toEqual({
      ok: false,
      reason: 'WRONG_TENANT_LINK',
    });
    expect(checkScopedLink(s2, { tenantId: null }, false)).toEqual({
      ok: false,
      reason: 'SCOPE_INCOMPLETE',
    });
    expect(
      checkScopedLink(s2, { tenantId: TENANT_B, organizationId: null }, true),
    ).toEqual({
      ok: false,
      reason: 'SCOPE_INCOMPLETE',
    });
    expect(checkScopedLink(s2, { tenantId: TENANT_B }, false)).toEqual({
      ok: true,
    });
  });

  it('reports schema uniques wider than the authority namespace', () => {
    const models = parsePrismaModels(`
model fixture_payments {
  id                String @id @db.Uuid
  tenant_id         String @db.Uuid
  payment_reference String?
  @@unique([tenant_id, payment_reference], map: "uq_fixture_payments_reference")
  @@schema("public")
}
model fixture_scoped_payments {
  id                  String @id @db.Uuid
  tenant_id           String @db.Uuid
  merchant_account_id String @db.Uuid
  provider_reference  String
  @@unique([tenant_id, merchant_account_id, provider_reference])
  @@schema("public")
}
model fixture_students {
  id               String @id @db.Uuid
  tenant_id        String @db.Uuid
  organization_id  String @db.Uuid
  admission_number String
  @@unique([tenant_id, admission_number])
  @@schema("public")
}
model fixture_school_students {
  id               String @id @db.Uuid
  tenant_id        String @db.Uuid
  organization_id  String @db.Uuid
  admission_number String
  @@unique([tenant_id, organization_id, admission_number])
  @@schema("public")
}
model fixture_global_refs {
  id                String @id @db.Uuid
  gateway_reference String @unique
  @@schema("public")
}
model fixture_auth_refs {
  id                String @id @db.Uuid
  payment_reference String @unique
  @@schema("auth")
}
`);
    expect(
      reviewNamespaceUniques(models).map((f) => `${f.subject}|${f.reason}`),
    ).toEqual([
      'fixture_payments.unique(tenant_id,payment_reference)|PROVIDER_REFERENCE_NOT_SCOPED_TO_MERCHANT_ACCOUNT',
      'fixture_students.unique(tenant_id,admission_number)|LEARNER_ID_NOT_SCOPED_TO_SCHOOL',
      'fixture_global_refs.unique(gateway_reference)|NAMESPACE_WITHOUT_TENANT',
      'fixture_global_refs.unique(gateway_reference)|PROVIDER_REFERENCE_NOT_SCOPED_TO_MERCHANT_ACCOUNT',
    ]);
  });
});
