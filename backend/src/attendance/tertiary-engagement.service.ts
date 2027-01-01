import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryEngagementQueryDto } from './dto/tertiary-engagement.dto';
import {
  requireTertiaryCapabilityOpaque,
  withTertiarySchema,
  type TertiaryActor,
} from './tertiary-attendance-decisions.helper';
import { readEngagement } from './tertiary-engagement-read.helper';

/**
 * FR-006 / US-86.5: engagement indicators are a separate analytics product,
 * never an attendance report or decision input. Without an approved model no
 * row is returned at all; under approval each row is published only at or
 * above the model's own minimum cohort with complete sources and valid bias
 * evidence, otherwise it is suppressed and routed to human review. The legacy
 * school at-risk indicator (analytics module) is not read here.
 */
@Injectable()
export class TertiaryEngagementService {
  constructor(private readonly prisma: PrismaService) {}

  list(
    actor: TertiaryActor,
    query: TertiaryEngagementQueryDto,
    now = new Date(),
  ) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapabilityOpaque(
        this.prisma,
        actor,
        'tertiary.analytics.engagement.read',
        now,
      );
      return readEngagement(this.prisma, actor, query, now);
    });
  }
}
