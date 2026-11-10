import { Inject, Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  ALUMNI_EVENT_GRANT_SOURCE,
  type AlumniEventGrantSource,
} from './alumni-event-capability.guard';
import {
  ALUMNI_EVENT_PORTS,
  type AlumniEventDeps,
  type AlumniEventPorts,
} from './alumni-event-model.helper';

/**
 * BPB-ALUMNI-EVENT-MODEL (feature 46) dependency holder. The behaviour lives
 * in the named helpers; this provider only binds Prisma, the audit writer,
 * the ports for facts other authorities own and the capability grant source.
 */
@Injectable()
export class AlumniEventModelService {
  readonly deps: AlumniEventDeps;

  constructor(
    prisma: PrismaService,
    audit: AuditService,
    @Inject(ALUMNI_EVENT_PORTS) ports: AlumniEventPorts,
    @Inject(ALUMNI_EVENT_GRANT_SOURCE) grants: AlumniEventGrantSource,
  ) {
    this.deps = { prisma, audit, ports, grants };
  }
}
