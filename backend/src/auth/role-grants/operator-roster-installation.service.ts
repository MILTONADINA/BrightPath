import {
  Inject,
  Injectable,
  Logger,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ROSTER_SEQUENCE_MAX_STEP } from './authority-source.operator.helper';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
  type OperatorRosterMarkStore,
  type OperatorRosterSource,
} from './authority-source.ports';
import { verifyOperatorRoster } from './authority-operator-roster.helper';

/**
 * Feature 30 FR-099: a deployment starts with its installed roster's order
 * recorded, so its reads work before any write and still write nothing. Only a
 * roster that verifies is recorded, only upwards and within FR-067's step.
 */
@Injectable()
export class OperatorRosterInstallation implements OnApplicationBootstrap {
  private readonly logger = new Logger(OperatorRosterInstallation.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(OPERATOR_ROSTER_SOURCE)
    private readonly roster: OperatorRosterSource,
    @Inject(OPERATOR_ROSTER_MARK)
    private readonly marks: OperatorRosterMarkStore,
  ) {}

  /** Never stops a start: an unrecorded roster refuses, as before. */
  async onApplicationBootstrap(): Promise<void> {
    try {
      const verified = verifyOperatorRoster(
        await this.roster.current(this.prisma),
        new Date(),
      );
      if (!verified) return;
      const floor = (await this.marks.read(this.prisma))?.sequence ?? 0;
      const step = verified.sequence - floor;
      if (step <= 0 || step > ROSTER_SEQUENCE_MAX_STEP) return;
      const { sequence, digest } = verified;
      // One transaction under the mark's lock; a lower order is never stored.
      await this.marks.raise({ sequence, digest }, this.prisma);
    } catch {
      this.logger.warn('operator_roster_installation_not_recorded');
    }
  }
}
