import * as draftFile from './ux-draft-file.helper';

describe('draftRestoreVerdict coverage gaps', () => {
  const part = { principal_id: 'p', tenant_id: 't', school_id: 's' };
  beforeEach(() => {
    jest.replaceProperty(draftFile, 'UX_DRAFT_JOURNEYS', { P: ['j1'] });
  });
  const draft = (over: Partial<draftFile.UxStoredDraft> = {}) => ({
    journey_id: 'j1',
    partition: part,
    encrypted: true,
    ...over,
  });

  it('refuses an unencrypted draft', () => {
    expect(
      draftFile.draftRestoreVerdict('P', draft({ encrypted: false }), part),
    ).toEqual({
      restore: false,
      reason: 'not_encrypted',
    });
  });
  it.each(['principal_id', 'tenant_id', 'school_id'] as const)(
    'refuses a draft from another %s',
    (k) => {
      expect(
        draftFile.draftRestoreVerdict('P', draft(), { ...part, [k]: 'other' }),
      ).toEqual({
        restore: false,
        reason: 'other_partition',
      });
    },
  );
  it('restores an encrypted draft from the same partition', () => {
    expect(draftFile.draftRestoreVerdict('P', draft(), { ...part })).toEqual({
      restore: true,
    });
  });
});
