import {
  discloseCatalogueRow,
  discloseOrCount,
  opaqueNotFound,
  principalForVerifiedSchool,
  requireDisclosed,
} from './disclosure-wiring.helper';
import {
  isolationDenialSnapshot,
  resetIsolationDenialCounts,
} from './isolation-denial-counter';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';

const OP = 'settings.tenant-config.effective' as const;
const principal = { tenantId: 't1', organizationIds: ['s1'] };
const project = jest.fn((r: { tenantId: string; v: number }) => r.v);

beforeEach(() => {
  resetIsolationDenialCounts();
  project.mockClear();
});

describe('opaqueNotFound', () => {
  it('is a registered not-found with no identifier', () => {
    const e = opaqueNotFound('Config');
    expect(e).toBeInstanceOf(DomainException);
    expect(e.message).toBe('Config not found');
    expect(e.getResponse()).toMatchObject({
      code: ErrorCode.PERSISTENCE_RESOURCE_NOT_FOUND,
    });
  });
});

describe('discloseOrCount', () => {
  it('projects an in-scope row and counts nothing', () => {
    expect(
      discloseOrCount(OP, principal, { tenantId: 't1', v: 7 }, false, project),
    ).toBe(7);
    expect(isolationDenialSnapshot()).toEqual([]);
  });
  it('returns null for a missing row without counting a denial', () => {
    expect(discloseOrCount(OP, principal, null, true, project)).toBeNull();
    expect(discloseOrCount(OP, principal, undefined, true, project)).toBeNull();
    expect(isolationDenialSnapshot()).toEqual([]);
  });
  it('refuses a foreign-tenant row before projecting and counts a TENANT denial', () => {
    expect(
      discloseOrCount(OP, principal, { tenantId: 't2', v: 1 }, false, project),
    ).toBeNull();
    expect(project).not.toHaveBeenCalled();
    expect(isolationDenialSnapshot()).toEqual([
      { operationId: OP, scopeClass: 'TENANT', count: 1 },
    ]);
  });
  it('counts a SCHOOL denial for a row at another school, accumulating', () => {
    const row = { tenantId: 't1', organizationId: 's2', v: 1 };
    discloseOrCount(OP, principal, row, true, project);
    discloseOrCount(OP, principal, row, true, project);
    expect(project).not.toHaveBeenCalled();
    expect(isolationDenialSnapshot()).toEqual([
      { operationId: OP, scopeClass: 'SCHOOL', count: 2 },
    ]);
  });
  it('discloses a school row at a covered school', () => {
    const row = { tenantId: 't1', organizationId: 's1', v: 3 };
    expect(discloseOrCount(OP, principal, row, true, project)).toBe(3);
  });
});

describe('requireDisclosed', () => {
  it('returns the projection when allowed', () => {
    expect(
      requireDisclosed(
        OP,
        principal,
        { tenantId: 't1', v: 5 },
        false,
        project,
        'X',
      ),
    ).toBe(5);
  });
  it('throws the same opaque not-found for missing and refused rows', () => {
    const missing = () =>
      requireDisclosed(OP, principal, null, false, project, 'Thing');
    const foreign = () =>
      requireDisclosed(
        OP,
        principal,
        { tenantId: 'tX', v: 1 },
        false,
        project,
        'Thing',
      );
    expect(missing).toThrow('Thing not found');
    expect(foreign).toThrow('Thing not found');
    expect(isolationDenialSnapshot()).toEqual([
      { operationId: OP, scopeClass: 'TENANT', count: 1 },
    ]);
  });
});

describe('discloseCatalogueRow', () => {
  const holder = { catalogueClasses: ['PROVISIONING' as const] };
  const proj = jest.fn((r: { scopeClass: string }) => r.scopeClass);
  const call = (
    row: { scopeClass: string | null | undefined } | null,
    p = holder,
  ) => discloseCatalogueRow(OP, 'PROVISIONING', p, row, proj, 'Intent');

  beforeEach(() => proj.mockClear());

  it('discloses a row of the held, expected closed class', () => {
    expect(call({ scopeClass: 'PROVISIONING' })).toBe('PROVISIONING');
    expect(isolationDenialSnapshot()).toEqual([]);
  });
  it('missing row is opaque not-found without counting', () => {
    expect(() => call(null)).toThrow('Intent not found');
    expect(isolationDenialSnapshot()).toEqual([]);
  });
  it.each([
    ['null class', null],
    ['undefined class', undefined],
    ['empty class', ''],
    ['wrong closed class', 'CONTROL_PLANE'],
    ['forged class', 'GLOBAL'],
  ])('refuses %s and counts it against the expected class', (_n, cls) => {
    expect(() => call({ scopeClass: cls })).toThrow('Intent not found');
    expect(proj).not.toHaveBeenCalled();
    expect(isolationDenialSnapshot()).toEqual([
      { operationId: OP, scopeClass: 'PROVISIONING', count: 1 },
    ]);
  });
  it('refuses a principal that does not hold the class', () => {
    expect(() =>
      call({ scopeClass: 'PROVISIONING' }, { catalogueClasses: [] }),
    ).toThrow('Intent not found');
    expect(() =>
      call(
        { scopeClass: 'PROVISIONING' },
        { catalogueClasses: ['CONTROL_PLANE'] },
      ),
    ).toThrow('Intent not found');
    expect(proj).not.toHaveBeenCalled();
  });
  it('refuses an expected class that is not a closed catalogue class', () => {
    expect(() =>
      discloseCatalogueRow(
        OP,
        'TENANT',
        { catalogueClasses: ['TENANT'] },
        { scopeClass: 'TENANT' },
        proj,
        'Intent',
      ),
    ).toThrow('Intent not found');
  });
});

describe('principalForVerifiedSchool', () => {
  it('narrows a tenant-wide grant to exactly the verified school', () => {
    expect(
      principalForVerifiedSchool(
        't1',
        { tenantWide: true, organizationIds: [] },
        's9',
      ),
    ).toEqual({ tenantId: 't1', organizationIds: ['s9'] });
  });
  it('keeps explicit schools of a school-scoped grant, not the verified one', () => {
    expect(
      principalForVerifiedSchool(
        't1',
        { tenantWide: false, organizationIds: ['a', 'b'] },
        's9',
      ),
    ).toEqual({ tenantId: 't1', organizationIds: ['a', 'b'] });
    expect(
      principalForVerifiedSchool(
        null,
        { tenantWide: false, organizationIds: [] },
        's9',
      ).tenantId,
    ).toBeNull();
  });
});
