import { Module } from '@nestjs/common';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
} from '../../auth/role-grants/authority-source.ports';
import { PrismaOperatorRosterMark } from '../../auth/role-grants/operator-roster-mark.store';
import { InstalledOperatorRosterSource } from '../../auth/role-grants/operator-roster.source';
import { PrismaModule } from '../../prisma/prisma.module';
import { ReleaseEvidenceDuty } from './release-evidence-duty';

/** The release evidence duties over the installed roster and the stored grant. */
@Module({
  imports: [PrismaModule],
  providers: [
    {
      provide: OPERATOR_ROSTER_SOURCE,
      useClass: InstalledOperatorRosterSource,
    },
    { provide: OPERATOR_ROSTER_MARK, useClass: PrismaOperatorRosterMark },
    ReleaseEvidenceDuty,
  ],
  exports: [ReleaseEvidenceDuty],
})
export class ReleaseEvidenceDutyModule {}
