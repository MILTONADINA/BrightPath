import {
  FileCustodyState as S,
  PurgeContext,
  decidePurge,
  reconcileLostDeleteResponse,
  transitionFile,
} from './file-custody-state';

describe('FR-015 declared cleanup and purge denial', () => {
  const ctx: PurgeContext = {
    state: S.CLEANUP,
    activeReferenceCount: 0,
    legalHold: false,
    expectedObjectKey: 'k1',
    expectedObjectVersion: 'v1',
    currentObjectKey: 'k1',
    currentObjectVersion: 'v1',
  };

  it('abandoned reservations and rejected uploads enter cleanup', () => {
    expect(transitionFile(S.RESERVED, 'RESERVATION_ABANDONED')).toEqual({
      ok: true,
      state: S.CLEANUP,
    });
    expect(transitionFile(S.REJECTED, 'BEGIN_CLEANUP')).toEqual({
      ok: true,
      state: S.CLEANUP,
    });
  });

  it('purges an unreferenced, unheld object in cleanup', () => {
    expect(decidePurge(ctx)).toEqual({ purge: true });
  });

  it('legal hold denies purge', () => {
    expect(decidePurge({ ...ctx, legalHold: true })).toEqual({
      purge: false,
      reason: 'LEGAL_HOLD',
    });
  });

  it('active references deny purge', () => {
    expect(decidePurge({ ...ctx, activeReferenceCount: 1 })).toEqual({
      purge: false,
      reason: 'ACTIVE_REFERENCES',
    });
  });

  it('an object outside cleanup is never purged', () => {
    expect(decidePurge({ ...ctx, state: S.ATTACHED })).toEqual({
      purge: false,
      reason: 'NOT_IN_CLEANUP',
    });
  });

  it('a duplicate worker never deletes another object at the same key', () => {
    expect(decidePurge({ ...ctx, currentObjectVersion: 'v2' })).toEqual({
      purge: false,
      reason: 'OBJECT_CHANGED',
    });
  });

  it('a lost delete response reconciles as purged, errors retry', () => {
    expect(reconcileLostDeleteResponse('NOT_FOUND')).toBe('PURGED');
    expect(reconcileLostDeleteResponse('DELETED')).toBe('PURGED');
    expect(reconcileLostDeleteResponse('ERROR')).toBe('RETRY');
  });
});
