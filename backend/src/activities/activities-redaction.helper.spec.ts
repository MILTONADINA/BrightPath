import { redactActivityAuditChanges } from './activities-redaction.helper';

describe('FR-010 activity audit redaction', () => {
  it('FR-010: learner names, images and consent free text are dropped at any depth', () => {
    const redacted = redactActivityAuditChanges({
      participation_id: 'p-1',
      learner_name: 'Amara Okafor-Nwosu',
      Photo: 'data:image/png;base64,AAAA',
      consent_text: 'Parent says yes but ...',
      nested: { first_name: 'Amara', status: 'enrolled', photos: ['x.jpg'] },
      list: [{ full_name: 'Amara Okafor', period: 'T1' }],
    });
    expect(redacted).toEqual({
      participation_id: 'p-1',
      nested: { status: 'enrolled' },
      list: [{ period: 'T1' }],
    });
    expect(JSON.stringify(redacted)).not.toMatch(/Amara|Okafor|base64/);
  });

  it('FR-010: absent or non-object audit changes produce no changes payload', () => {
    expect(redactActivityAuditChanges(undefined)).toBeUndefined();
    expect(redactActivityAuditChanges(null)).toBeUndefined();
    expect(redactActivityAuditChanges('Amara')).toBeUndefined();
    expect(redactActivityAuditChanges(['Amara'])).toBeUndefined();
  });
});
