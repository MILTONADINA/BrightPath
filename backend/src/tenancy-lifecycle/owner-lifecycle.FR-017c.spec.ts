import { elevationPurposeFor } from '../auth/web-credentials/elevation-purpose-routes';

it.each([
  ['SchoolCreateController', 'create'],
  ['SchoolGroupController', 'createGroup'],
  ['SchoolRenameController', 'rename'],
  ['SchoolMoveController', 'topology'],
  ['SchoolMoveController', 'move'],
  ['SchoolArchiveController', 'archive'],
  ['StaffTransferController', 'candidates'],
  ['StaffTransferController', 'transfer'],
])(
  'AC1 %s.%s requires fresh proof before idempotency',
  (controller, handler) => {
    expect(elevationPurposeFor(controller, handler)).toBe('TENANT_LIFECYCLE');
  },
);
