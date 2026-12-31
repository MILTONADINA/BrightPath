import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import {
  SIGNUP_PERSON_BFF_RUNTIME,
  type SignupPersonBffRuntime,
} from './signup-person-bff.runtime';

export const SIGNUP_REAPER_PERIOD_MS = 15 * 60_000;
const BATCH = 100;

/**
 * P8-64: expires abandoned sign-ups without waiting for a request. The runtime
 * exists only where practice sign-up is admitted, a long-lived process, so a
 * release runtime schedules nothing. Only pending records with no school are
 * touched; each run is bounded and rows are claimed with SKIP LOCKED, so two
 * instances expire a record once.
 */
@Injectable()
export class SignupReaperSchedule
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(SignupReaperSchedule.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(
    @Inject(SIGNUP_PERSON_BFF_RUNTIME)
    private readonly runtime: Pick<SignupPersonBffRuntime, 'safeguards'> | null,
  ) {}

  onApplicationBootstrap(): void {
    const { runtime } = this;
    if (!runtime) return;
    this.timer = setInterval(() => {
      // The detail is not logged: it could name a mailbox.
      runtime.safeguards.reaper
        .reap({ limit: BATCH, dryRun: false })
        .catch(() => this.logger.error('abandoned sign-up expiry failed'));
    }, SIGNUP_REAPER_PERIOD_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
