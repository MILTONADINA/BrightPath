import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { DURABLE_MUTATION_KEY } from '../common/durable-process/durable-mutation.decorator';
import { DurableProcessAdmissionGuard } from '../common/durable-process/durable-process-admission.guard';
import { SKIP_IDEMPOTENCY_KEY } from '../common/skip-idempotency.decorator';
import { ErrorCode } from '../common/errors/error-codes';
import {
  PROVIDER_CUSTODY_OPERATION_KEY,
  ProviderCustodyAdmissionGuard,
} from '../integrations/provider-custody-admission.guard';
import { ApiFileIssuanceController } from './api-file-issuance.controller';
import { FileLifecycleReadController } from './file-lifecycle-read.controller';

// OP-DEDUP-FILES: feature 54 owns POST /files/reservations,
// /files/reservations/:id/confirm, /files/:id/promote, /files/:id/attach and
// GET /files/:id/content. Each surviving handler keeps every route-level
// refusal of the removed feature 15 / 73 / 26 duplicate.

const FILE = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const req = {
  user: { sub: '33333333-3333-4333-8333-333333333333', tenant_id: 'tenant-1' },
} as never;
const issuance = ApiFileIssuanceController.prototype;

async function codeOf(
  run: () => Promise<unknown>,
): Promise<string | undefined> {
  try {
    await run();
  } catch (error) {
    const e = error as { code?: string; getResponse?: () => { code?: string } };
    return e.code ?? e.getResponse?.().code ?? (error as Error).message;
  }
  return undefined;
}

function issuanceHarness() {
  const prisma = { user_roles: { findMany: jest.fn(async () => []) } };
  const promotion = { promote: jest.fn() };
  const scanAttach = { attach: jest.fn(), scan: jest.fn() };
  const controller = new ApiFileIssuanceController(
    prisma as never,
    {} as never,
    {} as never,
    promotion as never,
    scanAttach as never,
  );
  return { controller, promotion, scanAttach };
}

describe('OP-DEDUP-FILES surviving feature 54 handlers keep the removed duplicates refusals', () => {
  it.each(['reserve', 'confirm'] as const)(
    '%s keeps the feature 15 durable admission, staff roles and intent contract',
    (m) => {
      const fn = issuance[m];
      expect(Reflect.getMetadata(GUARDS_METADATA, fn)).toContain(
        DurableProcessAdmissionGuard,
      );
      expect(Reflect.getMetadata(SKIP_ROLES_KEY, fn)).toBe(false);
      expect(Reflect.getMetadata(ROLES_KEY, fn)).not.toContain(
        UserRole.STUDENT,
      );
      expect(Reflect.getMetadata(ROLES_KEY, fn)).not.toContain(UserRole.PARENT);
      expect(Reflect.getMetadata(DURABLE_MUTATION_KEY, fn)).toMatchObject({
        catalogueOperationId: m === 'reserve' ? 'file.reserve' : 'file.confirm',
        mode: m === 'reserve' ? 'INTENT_ONLY' : 'INTERCEPTOR',
      });
    },
  );

  it('reserve never enters the shared idempotency cache (its response carries a capability)', () => {
    expect(Reflect.getMetadata(SKIP_IDEMPOTENCY_KEY, issuance.reserve)).toBe(
      true,
    );
  });

  it.each(['promote', 'attach'] as const)(
    '%s keeps the feature 73 custody admission and roles',
    (m) => {
      const fn = issuance[m];
      expect(Reflect.getMetadata(GUARDS_METADATA, fn)).toContain(
        ProviderCustodyAdmissionGuard,
      );
      expect(Reflect.getMetadata(PROVIDER_CUSTODY_OPERATION_KEY, fn)).toBe(
        'files.quarantine_lifecycle',
      );
      expect(Reflect.getMetadata(SKIP_ROLES_KEY, fn)).toBe(false);
      expect(Reflect.getMetadata(ROLES_KEY, fn)).toEqual([
        UserRole.ADMIN,
        UserRole.PRINCIPAL,
        UserRole.PLATFORM_ADMIN,
      ]);
    },
  );

  it('promote and attach refuse a missing Idempotency-Key before any domain call', async () => {
    const { controller, promotion, scanAttach } = issuanceHarness();
    const refused = 'A valid idempotency-key header is required';
    expect(
      await codeOf(() =>
        controller.promote(FILE, { organization_id: ORG }, req),
      ),
    ).toBe(refused);
    expect(
      await codeOf(() =>
        controller.attach(
          FILE,
          {
            organization_id: ORG,
            entity_type: 'student',
            entity_id: FILE,
          } as never,
          req,
        ),
      ),
    ).toBe(refused);
    expect(promotion.promote).not.toHaveBeenCalled();
    expect(scanAttach.attach).not.toHaveBeenCalled();
  });

  it('content keeps the feature 26 proxy role list', () => {
    const fn = FileLifecycleReadController.prototype.content;
    expect(Reflect.getMetadata(SKIP_ROLES_KEY, fn)).toBe(false);
    expect(Reflect.getMetadata(ROLES_KEY, fn)).toEqual(
      expect.arrayContaining([
        UserRole.STUDENT,
        UserRole.PARENT,
        UserRole.ADMIN,
        UserRole.LECTURER,
      ]),
    );
    expect(Reflect.getMetadata(ROLES_KEY, fn)).not.toContain(
      UserRole.PLATFORM_ADMIN,
    );
  });

  it('content answers 503 without a release-profile boundary declaration, before any read', async () => {
    const reader = { readContent: jest.fn() };
    const prisma = { user_roles: { findMany: jest.fn() } };
    const controller = new FileLifecycleReadController(
      prisma as never,
      reader as never,
      { current: async () => null },
    );
    expect(
      await codeOf(() =>
        controller.content(FILE, { organization_id: ORG }, req, {} as never),
      ),
    ).toBe(ErrorCode.STORAGE_PROXY_PROFILE_UNAVAILABLE);
    expect(reader.readContent).not.toHaveBeenCalled();
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });
});
