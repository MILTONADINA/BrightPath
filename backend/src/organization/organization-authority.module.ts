import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { InstitutionModelSandboxAdapter } from '../institution-model/institution-model-sandbox-adapter';
import { OrganizationCommunicationCompositionsController } from './organization-communication-compositions.controller';
import { OrganizationCommunicationCompositionsService } from './organization-communication-compositions.service';
import { OrganizationMerchantBindingsController } from './organization-merchant-bindings.controller';
import { OrganizationMerchantBindingsService } from './organization-merchant-bindings.service';
import { OrganizationNetworkReportsController } from './organization-network-reports.controller';
import { OrganizationNetworkReportsService } from './organization-network-reports.service';
import { OrganizationStaffAssignmentsController } from './organization-staff-assignments.controller';
import { OrganizationStaffAssignmentsService } from './organization-staff-assignments.service';

/**
 * Feature 62 separately authorized authorities (FR-009/010/011/013/014):
 * network reports, staff-to-leaf assignments, communication composition and
 * dispatch, merchant bindings. Every operation needs its named school grant
 * (institution-model-authority.capabilities.ts). The sandbox adapter is the
 * only provider path; no live provider is wired.
 */
@Module({
  imports: [PrismaModule],
  controllers: [
    OrganizationNetworkReportsController,
    OrganizationStaffAssignmentsController,
    OrganizationCommunicationCompositionsController,
    OrganizationMerchantBindingsController,
  ],
  providers: [
    OrganizationNetworkReportsService,
    OrganizationStaffAssignmentsService,
    OrganizationCommunicationCompositionsService,
    OrganizationMerchantBindingsService,
    InstitutionModelSandboxAdapter,
  ],
})
export class OrganizationAuthorityModule {}
