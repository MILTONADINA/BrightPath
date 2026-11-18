import { ForbiddenException } from '@nestjs/common';
import {
  ContactChangeGate,
  ContactChangeOperatorGate,
} from './identity-contact-change.guard';
import {
  createSandboxContactChangePorts,
  UNCONFIGURED_CONTACT_CHANGE_PORTS,
} from './identity-contact-change.ports';
import { IdentityContactChangeService } from './identity-contact-change.service';
import {
  digestsEqual,
  hashContactCode,
  normaliseContact,
} from './identity-contact-change-crypto.helper';

const mockCurrent = jest.fn();
jest.mock('./identity-contact-change-state.helper', () => ({
  ...jest.requireActual('./identity-contact-change-state.helper'),
  currentOwnContactChange: (...a: unknown[]) => mockCurrent(...a),
}));
jest.mock('./identity-requirement-gate', () => ({
  ...jest.requireActual('./identity-requirement-gate'),
  assertRequirementAdmitted: jest.fn(),
}));
const mockCap = jest.fn();
jest.mock('../common/capabilities/identity.capabilities', () => ({
  ...jest.requireActual('../common/capabilities/identity.capabilities'),
  assertIdentityCapability: (...a: unknown[]) => mockCap(...a),
}));

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const ACTOR = '00000000-0000-4000-8000-0000000000a2';

describe('contact-change crypto', () => {
  const saved = process.env.ENCRYPTION_KEY;
  afterEach(() => {
    if (saved === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = saved;
  });
  it('normalises phone numbers to plus and digits, email to lower-case', () => {
    expect(normaliseContact('phone', ' +254 (700) 123-456 ')).toBe(
      '+254700123456',
    );
    expect(normaliseContact('email', ' A@B.Test ')).toBe('a@b.test');
  });
  it('digestsEqual refuses a null expected digest and mismatched lengths', () => {
    expect(digestsEqual(null, 'aa')).toBe(false);
    expect(digestsEqual('aabb', 'aa')).toBe(false);
    expect(digestsEqual('', '')).toBe(false);
    expect(digestsEqual('aabb', 'aabb')).toBe(true);
  });
  it('fails closed with a generic error when the key is unavailable', () => {
    delete process.env.ENCRYPTION_KEY;
    expect(() => hashContactCode('c1', 'old', '123456')).toThrow(
      'Contact change key is unavailable',
    );
  });
});

describe('contact-change guards', () => {
  const ctx = (r: unknown): any => ({
    switchToHttp: () => ({ getRequest: () => r }),
  });
  beforeEach(() => mockCap.mockReset());
  it('ContactChangeGate admits when the release gate passes', () => {
    expect(new ContactChangeGate().canActivate(ctx({}))).toBe(true);
  });
  it('operator gate needs capability and a tenant-wide scope', () => {
    const wide = {
      authorizedRoles: ['admin'],
      organizationScope: {
        tenantId: TENANT,
        tenantWide: true,
        organizationIds: [],
      },
    };
    expect(new ContactChangeOperatorGate().canActivate(ctx(wide))).toBe(true);
    expect(mockCap).toHaveBeenCalledWith(
      ['admin'],
      'identity.contact.operator_assist',
    );
    expect(() =>
      new ContactChangeOperatorGate().canActivate(
        ctx({
          authorizedRoles: undefined,
          organizationScope: { ...wide.organizationScope, tenantWide: false },
        }),
      ),
    ).toThrow();
    expect(mockCap).toHaveBeenLastCalledWith(
      [],
      'identity.contact.operator_assist',
    );
  });
});

describe('contact-change ports', () => {
  it('unconfigured ports fail closed but demand a second administrator', async () => {
    const p = UNCONFIGURED_CONTACT_CHANGE_PORTS;
    const a: any = { changeId: 'c', principalId: 'p' };
    expect(await p.sendOldChannelCode(a)).toBe('failed');
    expect(await p.sendNewChannelCode(a)).toBe('failed');
    expect(await p.sendOldChannelNotice(a)).toBe('failed');
    expect(await p.applyContact(a)).toBe('failed');
    expect(await p.revokeOtherSessions(a)).toBe('failed');
    expect(await p.secondAdministratorAvailable(a)).toBe(true);
  });
  it('sandbox ports apply a change once and report options', async () => {
    const s = createSandboxContactChangePorts({
      apply: 'applied',
      oldChannel: 'unreachable',
      secondAdministrator: false,
    });
    const a: any = { changeId: 'c1', principalId: 'p1' };
    await s.applyContact(a);
    await s.applyContact(a);
    expect(s.applied).toEqual([{ principalId: 'p1', changeId: 'c1' }]);
    expect(
      await s.sendOldChannelCode({ ...a, code: '1', channel: 'email' }),
    ).toBe('unreachable');
    expect(s.outbox).toHaveLength(0);
    expect(await s.sendOldChannelNotice({ ...a, channel: 'email' })).toBe(
      'unreachable',
    );
    expect(await s.secondAdministratorAvailable(a)).toBe(false);
    const d = createSandboxContactChangePorts();
    expect(await d.sendOldChannelNotice({ ...a, channel: 'email' })).toBe(
      'sent',
    );
    expect(await d.secondAdministratorAvailable(a)).toBe(true);
  });
});

describe('IdentityContactChangeService', () => {
  const prisma = {} as any;
  const svc = new IdentityContactChangeService(prisma, {} as any);
  const req = (user: any): any => ({ user });
  it('current scopes the read to the verified session subject', async () => {
    mockCurrent.mockResolvedValue({ id: 'x' });
    await expect(
      svc.current(req({ sub: ACTOR, tenant_id: TENANT, sessionId: 's1' })),
    ).resolves.toEqual({ item: { id: 'x' } });
    expect(mockCurrent).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({
        tenantId: TENANT,
        principalId: ACTOR,
        sessionId: 's1',
      }),
      expect.any(Date),
    );
  });
  it('refuses a missing subject and an impersonating session', async () => {
    await expect(svc.current(req({ tenant_id: TENANT }))).rejects.toThrow(
      ForbiddenException,
    );
    await expect(
      svc.current(req({ sub: ACTOR, tenant_id: TENANT, actorSub: 'support' })),
    ).rejects.toThrow(ForbiddenException);
  });
});
