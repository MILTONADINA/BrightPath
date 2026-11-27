jest.mock('../common/purpose-keys.helper', () => ({
  purposeDigest: jest.fn(() => {
    throw new Error('missing');
  }),
  matchesPurposeDigest: jest.fn(() => {
    throw new Error('missing');
  }),
}));

import {
  digestInvitationContact,
  matchesInvitationContactDigest,
  normaliseInvitationContact,
} from './identity-invitation-token.helper';

describe('invitation contact digests', () => {
  it('trims and lower-cases the contact', () => {
    expect(normaliseInvitationContact('  Ada@School.EXAMPLE  ')).toBe(
      'ada@school.example',
    );
  });

  it('refuses when the contact purpose key is unavailable', () => {
    expect(() => digestInvitationContact('ada@school.example')).toThrow(
      'Invitation contact key is unavailable',
    );
    expect(() =>
      matchesInvitationContactDigest('stored', 'ada@school.example'),
    ).toThrow('Invitation contact key is unavailable');
  });
});
