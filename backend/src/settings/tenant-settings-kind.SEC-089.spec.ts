import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AiSettingsStore } from '../ai/ai-settings.store';
import { mergeJsonbColumn } from '../common/jsonb-merge.util';
import { evalPredicate, tokenize } from '../../test/support/sql-fake';

const TENANT = '10000000-0000-4000-8000-000000000001';
const ID = '30000000-0000-4000-8000-000000000001';

function conditionalStore(tenantId: string, category: string) {
  const row = {
    id: ID,
    tenant_id: tenantId,
    setting_category: category,
    settings: { canary: 'unchanged' },
  };
  const effects: number[] = [];
  const $executeRaw = jest.fn(async (sql: Prisma.Sql) => {
    // Identifier quoting is irrelevant to these lower-case fixture columns.
    // Predicate evaluation is shared with the existing GDPR/AI SQL doubles.
    const normalized = Prisma.sql(
      sql.strings.map((part) => part.replaceAll('"', '')),
      ...sql.values,
    );
    const tokens = tokenize(normalized);
    const index = tokens.findIndex(
      (token) => token.k === 'word' && token.v.toUpperCase() === 'WHERE',
    );
    if (index < 0) throw new Error('Unconditional fixture write');
    const count = Number(
      evalPredicate(tokens.slice(index + 1), { columns: row }),
    );
    effects.push(count);
    return count;
  });
  return { row, effects, $executeRaw };
}

describe('SEC-089 INV-TENANCY-001/002/089 shared-table conditional writers', () => {
  it.each([
    ['other-tenant', 'ai_settings', 0],
    [TENANT, 'session_settings', 0],
    [TENANT, 'ai_settings', 1],
  ])(
    'AI settings retains tenant and kind at write time: %s %s',
    async (tenant, category, expected) => {
      const store = conditionalStore(String(tenant), String(category));
      const module = await Test.createTestingModule({
        providers: [
          {
            provide: PrismaService,
            useValue: {
              $executeRaw: store.$executeRaw,
              // Simulate the category/tenant changing between discovery and the write.
              tenant_settings: { findFirst: async () => ({ id: ID }) },
            },
          },
        ],
      }).compile();
      await new AiSettingsStore(module.get(PrismaService)).updateSettings(
        TENANT,
        { daily_limit: 2 },
      );
      expect(store.effects).toEqual([expected]);
      expect(store.row.settings).toEqual({ canary: 'unchanged' });
    },
  );

  it.each([
    ['other-tenant', 'child_consent_policy', 0],
    [TENANT, 'session_settings', 0],
    [TENANT, 'child_consent_policy', 1],
  ])(
    'policy merge retains tenant and kind at write time: %s %s',
    async (tenant, category, expected) => {
      const store = conditionalStore(String(tenant), String(category));
      expect(
        await mergeJsonbColumn(store, {
          table: 'tenant_settings',
          column: 'settings',
          id: ID,
          tenantId: TENANT,
          settingCategory: 'child_consent_policy',
          patch: { enabled: false },
        }),
      ).toBe(expected);
      expect(store.row.settings).toEqual({ canary: 'unchanged' });
    },
  );

  it('requires an explicit category before constructing a shared-table merge', async () => {
    const store = conditionalStore(TENANT, 'session_settings');
    await expect(
      mergeJsonbColumn(store, {
        table: 'tenant_settings',
        column: 'settings',
        id: ID,
        tenantId: TENANT,
        patch: { enabled: false },
      }),
    ).rejects.toThrow('A tenant_settings merge requires its setting category');
    expect(store.$executeRaw).not.toHaveBeenCalled();
  });
});
