import { projectResponse } from '../../common/validation/response-projection';
import { AlumniEvidencePageDto } from './alumni-outcomes-evidence.dto';

/** The projection keeps the published values and nothing undeclared. */
describe('alumni evidence page projection', () => {
  it('keeps data and the two instants of each item and drops other keys', () => {
    const item = {
      version_id: 'v',
      submission_id: 's',
      subject_key: 'PORTAL:JOURNEY',
      version: 1,
      supersedes_version_id: null,
      policy_version_ref: 'p',
      as_of: new Date('2026-01-01T00:00:00Z'),
      expires_at: new Date('2026-02-01T00:00:00Z'),
      state: 'AVAILABLE',
      data: { numerator: 3, denominator: 4 },
    };
    const page = {
      pagination: 'LIVE_KEYSET',
      data: [item],
      next_cursor: null,
    };

    expect(
      projectResponse(AlumniEvidencePageDto, {
        ...page,
        data: [{ ...item, published_by: 'x' }],
      }),
    ).toEqual(page);
  });
});
