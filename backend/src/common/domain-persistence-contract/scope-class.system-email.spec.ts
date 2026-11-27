import { parsePrismaModels } from './prisma-schema-parser.helper';
import { reviewModelScope } from './scope-class.helper';
import { SYSTEM_IDENTITY_EMAIL_TABLES } from '../graph-domain-persistence-policy-helper';

describe('SYSTEM_IDENTITY_EMAIL store-only closed catalogue', () => {
  it.each(SYSTEM_IDENTITY_EMAIL_TABLES)(
    'registers only %s with the CTO store contract',
    (table) => {
      const [model] = parsePrismaModels(
        `model ${table} {\n id String @id @db.Uuid\n @@schema("public")\n}`,
      );
      expect(
        reviewModelScope(model, {
          table,
          declaredClass: 'SYSTEM_IDENTITY_EMAIL',
          owner: 'identity platform',
          file: 'store.sql',
        }),
      ).toEqual([]);
    },
  );

  it('still refuses an unregistered tenantless table, including a forged system declaration', () => {
    const table = 'unregistered_system_mail';
    const [model] = parsePrismaModels(
      `model ${table} {\n id String @id @db.Uuid\n @@schema("public")\n}`,
    );
    expect(reviewModelScope(model, undefined).map((f) => f.reason)).toEqual([
      'MISSING_TENANT_WITHOUT_CLOSED_CLASS',
    ]);
    expect(
      reviewModelScope(model, {
        table,
        declaredClass: 'SYSTEM_IDENTITY_EMAIL',
        owner: 'identity platform',
        file: 'forged.sql',
      }).map((f) => f.reason),
    ).toEqual(['UNKNOWN_SCOPE_CLASS']);
  });
});
