import {
  resolvePartitionAccess,
  type PurposeGrant,
} from './conduct-partition-grant.policy';

const grant: PurposeGrant = {
  principalId: 'person',
  tenantId: 'tenant',
  organizationId: 'school',
  partition: 'witness',
  expiresAt: null,
  incidentId: 'first',
};
function read(incidentId?: string, held = grant) {
  return resolvePartitionAccess({
    ...held,
    incidentId,
    grants: [held],
    requested: ['witness', 'allegation'],
    at: new Date(),
  }).granted;
}

test('J141 a record grant never grants a sibling incident or a whole school', () => {
  expect(read('second')).toEqual([]);
  expect(read()).toEqual([]);
  expect(read('first')).toEqual(['witness']);
  expect(read('second', { ...grant, incidentId: null })).toEqual(['witness']);
  expect(
    read('first', { ...grant, expiresAt: new Date(0).toISOString() }),
  ).toEqual([]);
});
