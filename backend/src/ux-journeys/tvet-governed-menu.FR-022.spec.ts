import {
  RECORD_SCREEN_APPROVER_LISTS,
  recordScreenVocabulary,
} from './record-screen-publication.helper';

describe('feature 91 FR-022 competency approvals menu publication', () => {
  it('publishes the qualification list to the named approver family', () => {
    expect(
      RECORD_SCREEN_APPROVER_LISTS.competency_assessor_qualifications,
    ).toBe('tvet.assessor_qualification_request.list');
    expect(recordScreenVocabulary()).toContain(
      'tvet.assessor_qualification_request.list',
    );
  });
});
