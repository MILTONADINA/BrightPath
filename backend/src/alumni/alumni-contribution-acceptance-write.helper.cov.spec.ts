import { acceptedView } from './alumni-contribution-acceptance-write.helper';

describe('acceptedView', () => {
  it('projects an accepted in-kind offer without a money amount', () => {
    expect(acceptedView('fam-1', { id: 'acc-1', version_no: 2, custody_outcome: 'held' })).toMatchObject({
      id: 'fam-1',
      acceptance_id: 'acc-1',
      acceptance_version: 2,
      state: 'ACCEPTED',
      custody_outcome: 'held',
    });
  });
});
