import {
  FileProxyRevalidationGate,
  type FileAuthorityBinding,
} from './file-proxy-revalidation.policy';

const bound: FileAuthorityBinding = Object.freeze({
  principalId: 'principal-a',
  relationshipId: 'rel-a',
  tenantId: 'tenant-a',
  schoolId: 'school-1',
  purpose: 'ASSIGNMENT_READ',
  objectKey: 'obj-1',
  objectVersion: 'v1',
  profileGeneration: 7,
});

describe('FileProxyRevalidationGate coverage gaps', () => {
  const mk = (declaration: {
    profileId: string;
    maxBytes: number;
    maxMillis: number;
  }) =>
    new FileProxyRevalidationGate(
      bound,
      declaration,
      async () => ({ ...bound }),
      () => 0,
    );
  const decl = () => ({ profileId: 'p1', maxBytes: 100, maxMillis: 1000 });

  it('stops a request made before the first byte was revalidated, and the stop is sticky', async () => {
    const gate = mk(decl());
    const first = await gate.beforeRequest('RANGE');
    expect(first).toMatchObject({
      proceed: false,
      boundary: 'RANGE',
      reason: 'FIRST_BYTE_NOT_REVALIDATED',
    });
    expect(await gate.beforeRequest()).toMatchObject({
      reason: 'ALREADY_STOPPED',
    });
    const second = await gate.beforeChunk(1);
    expect(second).toMatchObject({ proceed: false, reason: 'ALREADY_STOPPED' });
    expect(gate.isStopped).toBe(true);
  });

  it('counts delivered bytes and ignores non-positive deliveries', () => {
    const gate = mk(decl());
    gate.recordDelivered(0);
    gate.recordDelivered(-4);
    gate.recordDelivered(7);
    expect(gate.totalDeliveredBytes).toBe(7);
  });

  it('stops a chunk when the boundary declaration is withdrawn after the first byte', async () => {
    const declaration = decl();
    const gate = mk(declaration);
    expect((await gate.beforeFirstByte()).proceed).toBe(true);
    declaration.maxBytes = 0;
    expect(await gate.beforeChunk(1)).toMatchObject({
      proceed: false,
      reason: 'NO_BOUNDARY_DECLARATION',
    });
  });
});
