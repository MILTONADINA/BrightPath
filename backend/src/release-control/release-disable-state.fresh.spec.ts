import { ReleaseDisableStateService } from './release-disable-state.service';

/**
 * INV-AUTHZ-028 / ADR-007 section 7: in a release-restricted runtime the
 * feature-39 guard reads the emergency-disable row uncached and can only deny.
 */
describe('ReleaseDisableStateService.isDisabledFresh', () => {
  const build = () => {
    const findUnique = jest.fn();
    const svc = new ReleaseDisableStateService({
      release_control_state: { findUnique },
    } as never);
    return { svc, findUnique };
  };

  it('reads the durable row on every call, so a new disable row takes effect at once', async () => {
    const { svc, findUnique } = build();
    findUnique.mockResolvedValueOnce({ emergency_disabled: false });
    findUnique.mockResolvedValueOnce({ emergency_disabled: true });
    findUnique.mockResolvedValueOnce(null);
    await expect(svc.isDisabledFresh()).resolves.toBe(false);
    await expect(svc.isDisabledFresh()).resolves.toBe(true);
    await expect(svc.isDisabledFresh()).resolves.toBe(false);
    expect(findUnique).toHaveBeenCalledTimes(3);
  });

  it('denies when the row is unreadable and honours the local disable without a read', async () => {
    const { svc, findUnique } = build();
    findUnique.mockRejectedValueOnce(new Error('down'));
    await expect(svc.isDisabledFresh()).resolves.toBe(true);
    svc.disableLocally();
    await expect(svc.isDisabledFresh()).resolves.toBe(true);
    expect(findUnique).toHaveBeenCalledTimes(1);
  });
});
