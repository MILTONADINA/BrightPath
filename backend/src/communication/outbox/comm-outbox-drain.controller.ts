import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { CronSecretGuard } from '../../common/guards/cron-secret.guard';
import {
  CommOutboxWorkerService,
  type OutboxDrainResult,
} from './comm-outbox-worker.service';

/**
 * Internal outbox drain, invoked by Vercel Cron (GET) behind CronSecretGuard. It
 * accepts no tenant or row parameter; the worker claims by lease, so concurrent
 * invocations are safe. Excluded from the public OpenAPI surface.
 */
@ApiExcludeController()
@Controller('internal/cron/comm-outbox')
@UseGuards(CronSecretGuard)
export class CommOutboxDrainController {
  constructor(private readonly worker: CommOutboxWorkerService) {}

  @Get()
  run(): Promise<OutboxDrainResult> {
    return this.worker.drain(50);
  }
}
