import { Module } from '@nestjs/common';
import { BoardingDietLimitsController } from './boarding-diet-limits.controller';

export const BOARDING_DIET_LIMIT_CONTROLLERS: (typeof BoardingDietLimitsController)[] =
  [];

@Module({})
export class BoardingDietLimitsModule {}
