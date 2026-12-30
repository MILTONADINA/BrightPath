import { ForbiddenException } from '@nestjs/common';
import { ProviderDataExchangeImportController } from './provider-data-exchange-import.controller';
import { ProviderDataExchangeImportService } from './provider-data-exchange-import.service';

/**
 * INV-CONTRACT-023: the inbound import route publishes no 2xx. In release 1
 * it is refusal-only (O-74-3: no import connection) and the
 * `exchange.import.create` grant table is empty (OWNER-GRANT-001), so the real
 * service answers every caller with the typed 403 before any read.
 */
const TENANT = '00000000-0000-4000-8000-0000000000b1';
const ACTOR = '00000000-0000-4000-8000-0000000000b2';

describe('INV-CONTRACT-023 provider data exchange import publishes only its refusals', () => {
  it.each([['admin'], ['principal'], ['super_admin']])(
    'importResults answers a %s with the typed 403 and reads nothing',
    async (role) => {
      const prisma = new Proxy(
        {},
        {
          get: () => {
            throw new Error('the refusal must come before any read');
          },
        },
      );
      const controller = new ProviderDataExchangeImportController(
        new ProviderDataExchangeImportService(prisma as never),
      );
      const refusal: unknown = await controller
        .importResults(
          {
            user: { sub: ACTOR, tenant_id: TENANT },
            authorizedRoles: [role],
          } as never,
          {
            intent_id: '00000000-0000-4000-8000-0000000000b3',
            connection: 'exam-board',
            kind: 'EXAM_RESULT',
            records: [],
          } as never,
        )
        .catch((error: unknown) => error);
      expect(refusal).toBeInstanceOf(ForbiddenException);
      expect((refusal as ForbiddenException).getStatus()).toBe(403);
      expect((refusal as ForbiddenException).getResponse()).toMatchObject({
        code: 'CAPABILITY_REQUIRED',
        details: { capability: 'exchange.import.create' },
      });
    },
  );

  it('importResults documents no 2xx, only its refusals', () => {
    const statuses = Object.keys(
      (Reflect.getMetadata(
        'swagger/apiResponse',
        ProviderDataExchangeImportController.prototype.importResults,
      ) ?? {}) as Record<string, unknown>,
    );
    expect(statuses.filter((status) => /^2\d\d$/.test(status))).toEqual([]);
    expect(statuses.sort()).toEqual(['403', '409', '422']);
  });
});
