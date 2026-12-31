import { Module } from '@nestjs/common';
import { familyControllersInBuild } from '../common/department-family-release.helper';
import { PrismaModule } from '../prisma/prisma.module';
import { BoardingDietLimitsController } from './boarding-diet-limits.controller';

/** Boarding family: absent from a release-restricted runtime (FR-014 DL-7). */
export const BOARDING_DIET_LIMIT_CONTROLLERS = familyControllersInBuild(
  'BP-DEPT-BOARDING-001',
  [BoardingDietLimitsController],
);

@Module({
  imports: [PrismaModule],
  controllers: [...BOARDING_DIET_LIMIT_CONTROLLERS],
})
export class BoardingDietLimitsModule {}
