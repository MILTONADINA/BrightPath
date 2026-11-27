import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveAssetLeafContext } from '../assets/asset-stock-model.helper';
import { MaintenanceCompletionCorrectionDto } from './dto/maintenance-completion-correction.dto';
import { correctCompletionAtomic } from './maintenance-completion-correction.helper';

/**
 * FR-006 (BP-BLUEPRINT-0752-001): completion corrections. The route is not in
 * the spec's API table, so its capability has no grant source: every caller is
 * refused (deny by default) before any domain read, until OWNER-GRANT-001
 * declares who may correct a completion. A group-root role without a school
 * leaf grant is refused too.
 */
@Injectable()
export class MaintenanceCompletionCorrectionService {
  constructor(private readonly prisma: PrismaService) {}

  async correct(
    userId: string,
    requestId: string,
    dto: MaintenanceCompletionCorrectionDto,
  ) {
    const ctx = await resolveAssetLeafContext(
      this.prisma,
      userId,
      'asset.maintenance.completion.correct',
    );
    return correctCompletionAtomic(this.prisma, ctx, requestId, userId, dto);
  }
}
