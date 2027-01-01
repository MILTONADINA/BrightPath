import { GUARDS_METADATA } from '@nestjs/common/constants';
import { OwnerSchoolsController } from '../owner/owner-schools.controller';
import { OwnerOrganizationSchoolsController } from '../owner/owner-organization-schools.controller';
import { OwnerController } from '../owner/owner.controller';
import { OrganizationInstitutionsController } from '../organization/organization-institutions.controller';
import { OrganizationSchoolController } from '../organization/organization-school.controller';
import {
  RetiredSchoolCreation,
  RetiredSchoolDeletion,
  RetiredSchoolRename,
} from './retired-school-write.guard';

it.each([
  [OwnerSchoolsController.prototype.updateSchool, RetiredSchoolRename],
  [OwnerSchoolsController.prototype.deleteSchool, RetiredSchoolDeletion],
  [OwnerController.prototype.updateOrganization, RetiredSchoolRename],
  [
    OwnerOrganizationSchoolsController.prototype.createSchool,
    RetiredSchoolCreation,
  ],
  [OrganizationSchoolController.prototype.updateSchool, RetiredSchoolRename],
  [OrganizationInstitutionsController.prototype.create, RetiredSchoolCreation],
] as const)(
  'legacy handler %p refuses before idempotency',
  (handler, guard) => {
    expect(Reflect.getMetadata(GUARDS_METADATA, handler)).toContain(guard);
  },
);
