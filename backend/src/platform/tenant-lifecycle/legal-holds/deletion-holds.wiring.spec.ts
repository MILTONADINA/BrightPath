/**
 * The binding the wiring owner makes: the real PlatformTenantLifecycleModule
 * with DELETION_LEGAL_HOLDS bound to the register adapter. Everything else the
 * module binds stays as it is; only the database is a test double.
 */
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../../prisma/prisma.service';
import { PrismaModule } from '../../../prisma/prisma.module';
import { DeletionPlanService } from '../deletion-plan.service';
import { DELETION_LEGAL_HOLDS } from '../deletion-plan.ports';
import { PlatformTenantLifecycleModule } from '../platform-tenant-lifecycle.module';
import { PrivacyRegisterLegalHolds } from './privacy-register-legal-holds';
import {
  ACTOR,
  HOLD,
  holdRow,
  makeDb,
  TENANT,
} from './deletion-holds-db.spec-helper';

describe('AC6 module wiring of the legal-hold register', () => {
  it('BP-TENANT-DELETE-001 FR-019 AC6: the deletion-plan service resolves with DELETION_LEGAL_HOLDS bound to the adapter', async () => {
    const db = makeDb();
    db.register.rows.push(holdRow());
    // Nest asks every provider for its lifecycle hooks; the table double
    // refuses unknown members, so answer "no such hook".
    const prisma = new Proxy(db.prisma, {
      get: (target, prop) =>
        typeof prop === 'string' && /^(on|before)[A-Z]/.test(prop)
          ? undefined
          : (Reflect.get(target, prop) as unknown),
    });
    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, PlatformTenantLifecycleModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .overrideProvider(DELETION_LEGAL_HOLDS)
      .useClass(PrivacyRegisterLegalHolds)
      .compile();

    expect(
      moduleRef.get(DELETION_LEGAL_HOLDS, { strict: false }),
    ).toBeInstanceOf(PrivacyRegisterLegalHolds);
    const plan = await moduleRef
      .get(DeletionPlanService, { strict: false })
      .createDryRun(TENANT, ACTOR, { reason: 'exit', intent_id: 'w-1' });
    expect(plan.holds_status).toBe('known');
    expect(plan.items.every((item) => item.hold_ref === HOLD)).toBe(true);
    await moduleRef.close();
  });
});
