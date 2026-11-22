import { boundaryFixture } from './system-email-boundary.spec-helper';

describe('System email initiation fault containment', () => {
  it('CAS loser never calls provider (CAS winner mutation proof)', async () => {
    const f = boundaryFixture();
    f.cas.mockResolvedValue(false);
    await expect(f.boundary.send(f.context)).resolves.toMatchObject({
      success: false,
      effectState: 'INDETERMINATE',
    });
    expect(f.initiate).not.toHaveBeenCalled();
    expect(f.reference).not.toHaveBeenCalled();
  });

  it('parallel initiators have only one CAS winner and one provider call', async () => {
    const f = boundaryFixture();
    await Promise.all(
      Array.from({ length: 12 }, () => f.boundary.send(f.context)),
    );
    expect(f.initiate).toHaveBeenCalledTimes(1);
    expect(f.current()?.state).toBe('INDETERMINATE');
  });

  it('reservation/audit transaction outage prevents initiation', async () => {
    const f = boundaryFixture();
    f.reserve.mockRejectedValueOnce(new Error('RESERVATION_AUDIT_OUTAGE'));
    await expect(f.boundary.send(f.context)).resolves.toMatchObject({
      success: false,
    });
    expect(f.cas).not.toHaveBeenCalled();
    expect(f.initiate).not.toHaveBeenCalled();
  });

  it('CAS/audit outage prevents provider calls', async () => {
    const f = boundaryFixture();
    f.cas.mockRejectedValueOnce(new Error('INITIATION_AUDIT_OUTAGE'));
    await expect(f.boundary.send(f.context)).resolves.toMatchObject({
      success: false,
      effectState: 'INDETERMINATE',
    });
    expect(f.initiate).not.toHaveBeenCalled();
  });

  it('lost CAS response after commit never initiates again', async () => {
    const f = boundaryFixture();
    const cas = f.cas.getMockImplementation()!;
    f.cas.mockImplementationOnce(async () => {
      await cas();
      throw new Error('LOST_CAS_RESPONSE');
    });
    await expect(f.boundary.send(f.context)).resolves.toMatchObject({
      success: false,
      effectState: 'INDETERMINATE',
    });
    await f.boundary.send(f.context);
    expect(f.current()?.state).toBe('INDETERMINATE');
    expect(f.initiate).not.toHaveBeenCalled();
  });

  it('provider acceptance then timeout preserves unknown and never resends', async () => {
    const f = boundaryFixture();
    f.initiate.mockRejectedValueOnce(new Error('ACCEPTED_THEN_TIMEOUT'));
    await expect(f.boundary.send(f.context)).resolves.toMatchObject({
      success: false,
      effectState: 'INDETERMINATE',
    });
    await f.boundary.send(f.context);
    expect(f.initiate).toHaveBeenCalledTimes(1);
    expect(f.current()?.state).toBe('INDETERMINATE');
    expect(f.reference).not.toHaveBeenCalled();
  });

  it.each([
    null,
    {},
    { reference: '' },
    { reference: 42 },
    { reference: 'x'.repeat(513) },
  ])('malformed provider response %j never resends', async (response) => {
    const f = boundaryFixture();
    f.initiate.mockImplementationOnce(async () => response);
    await expect(f.boundary.send(f.context)).resolves.toMatchObject({
      success: false,
      effectState: 'INDETERMINATE',
    });
    await f.boundary.send(f.context);
    expect(f.initiate).toHaveBeenCalledTimes(1);
    expect(f.reference).not.toHaveBeenCalled();
    expect(f.current()?.state).toBe('INDETERMINATE');
  });

  it('provider-reference persistence outage remains unknown with no resend', async () => {
    const f = boundaryFixture();
    f.reference.mockRejectedValueOnce(new Error('REFERENCE_AUDIT_OUTAGE'));
    await expect(f.boundary.send(f.context)).resolves.toMatchObject({
      success: false,
      effectState: 'INDETERMINATE',
    });
    await f.boundary.send(f.context);
    expect(f.initiate).toHaveBeenCalledTimes(1);
    expect(f.current()?.state).toBe('INDETERMINATE');
  });

  it('denial audit failure is observable and cannot initiate', async () => {
    const f = boundaryFixture();
    f.change({ admitted: false });
    f.auditDenied.mockRejectedValueOnce(new Error('DENIAL_AUDIT_OUTAGE'));
    await expect(f.boundary.send(f.context)).rejects.toThrow(
      'DENIAL_AUDIT_OUTAGE',
    );
    expect(f.initiate).not.toHaveBeenCalled();
  });
});
