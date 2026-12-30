import { GUARDS_METADATA } from '@nestjs/common/constants';
import { AlumniEventModelController } from './alumni-event-model.controller';
import { AlumniEventPublishGrantGuard } from './alumni-event-staff-grant.guard';

const ORG = '11111111-1111-4111-8111-111111111111';
const EVT = '22222222-2222-4222-8222-222222222222';

function ctx(req: unknown) {
  return { switchToHttp: () => ({ getRequest: () => req }) } as any;
}
function setup(event: unknown, caps: string[]) {
  const prisma = {
    alumni_events: { findFirst: jest.fn().mockResolvedValue(event) },
  };
  const grants = {
    capabilitiesFor: jest.fn().mockResolvedValue(new Set(caps)),
  };
  return {
    prisma,
    grants,
    guard: new AlumniEventPublishGrantGuard(prisma as any, grants as any),
  };
}
const req = (body: unknown = {}) => ({
  user: { sub: 'staff-1', tenant_id: 'tn-1' },
  organizationScope: { tenantWide: false, organizationIds: [ORG] },
  params: { id: EVT },
  body,
});
const code = (p: Promise<unknown>) =>
  p.then(
    () => 'ALLOWED',
    (e) => e?.code ?? e?.response?.code ?? e?.message,
  );

describe('OP-DEDUP-FU-ALUMNI-GRANT feature 48 staff grant on the publish survivor', () => {
  it('the survivor publish handler runs the grant guard', () => {
    expect(
      Reflect.getMetadata(
        GUARDS_METADATA,
        AlumniEventModelController.prototype.publish,
      ),
    ).toContain(AlumniEventPublishGrantGuard);
  });

  it('allows a staff member holding alumni.event.publish at the event school', async () => {
    const { guard, grants, prisma } = setup({ organization_id: ORG }, [
      'alumni.event.publish',
    ]);
    expect(await code(guard.canActivate(ctx(req())))).toBe('ALLOWED');
    expect(prisma.alumni_events.findFirst).toHaveBeenCalledWith({
      where: { id: EVT, tenant_id: 'tn-1' },
      select: { organization_id: true },
    });
    expect(grants.capabilitiesFor).toHaveBeenCalledWith({
      tenantId: 'tn-1',
      organizationId: ORG,
      userId: 'staff-1',
    });
  });

  it('refuses without the grant', async () => {
    const { guard } = setup({ organization_id: ORG }, []);
    expect(await code(guard.canActivate(ctx(req())))).toBe(
      'ALUMNI.CAPABILITY.MISSING',
    );
  });

  it('derives the school from the event record, never from the body', async () => {
    const other = '33333333-3333-4333-8333-333333333333';
    const { guard, grants } = setup({ organization_id: other }, [
      'alumni.event.publish',
    ]);
    expect(
      await code(guard.canActivate(ctx(req({ organization_id: ORG })))),
    ).not.toBe('ALLOWED');
    expect(grants.capabilitiesFor).not.toHaveBeenCalled();
  });

  it('answers not found for an unknown or foreign-tenant event', async () => {
    const { guard, grants } = setup(null, ['alumni.event.publish']);
    expect(await code(guard.canActivate(ctx(req())))).not.toBe('ALLOWED');
    expect(grants.capabilitiesFor).not.toHaveBeenCalled();
  });
});
