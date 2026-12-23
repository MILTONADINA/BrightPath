/**
 * The school modules of platform operations (feature 55 governed records):
 * evidence holds and national exam results. It enables nothing: each route is
 * catalogued and admitted by no manifest, and no school authority is bound, so
 * every person is refused. The operator modules hold no route until a platform
 * operator execution identity exists.
 */
import { Module } from '@nestjs/common';
import { KcseResultsModule } from '../analytics/governed-kcse-results.module';
import { EvidenceHoldsModule } from '../files/usage/governed-evidence-holds.module';

@Module({ imports: [EvidenceHoldsModule, KcseResultsModule] })
export class PlatformOpsWiringModule {}
