import { Injectable } from '@nestjs/common';
import {
  partitionWriteCapability,
  type StaffDataPartition,
} from '../common/capabilities/employment-relationships.capabilities';
import { EncryptionService } from '../common/encryption.service';
import { beforeWrite } from '../common/errors/before-write.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { EmploymentPartitionWriteDto } from './dto/employment-partition-write.dto';
import {
  fromColumns,
  partitionSelect,
  partitionValues,
  type PartitionValues,
  toColumns,
} from './employment-partition-values';
import {
  type EmploymentTx,
  loadScopedEmployment,
  mapEmploymentWriteError,
  replayOrRefuse,
  SERIALIZABLE,
  writeEmploymentAudit,
} from './employment-relationships.helper';
import { partitionDelegate } from './employment-relationships-partition.helper';
import {
  type EmploymentActor,
  fenceEmploymentWrite,
  isOwnStaffRecord,
  ownCaseRefused,
} from './employment-write-fence.helper';

/** Feature 17 CAP-PARTITION-WRITE: one partition, one appended row. */
@Injectable()
export class EmploymentPartitionWriteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
  ) {}

  async write(
    actor: EmploymentActor,
    scope: ActorOrganizationScope,
    employmentId: string,
    partition: StaffDataPartition,
    dto: EmploymentPartitionWriteDto,
  ) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const { employment, values, replay } = await beforeWrite(() =>
          this.check(tx, actor, scope, employmentId, partition, dto),
        );
        if (replay)
          return this.answer(replay, employment, partition, actor.actorId);
        const row = await partitionDelegate(tx, partition).create({
          data: {
            tenant_id: actor.tenantId,
            organization_id: employment.organization_id,
            employment_id: employment.id,
            classification: partition,
            actor_id: actor.actorId,
            intent_id: dto.intent_id,
            ...toColumns(partition, values, this.encryption),
          },
        });
        await writeEmploymentAudit(tx, {
          tenantId: actor.tenantId,
          organizationId: employment.organization_id,
          actorId: actor.actorId,
          action: `employment.partition.write.${partition}`,
          resourceType: 'hr_employment',
          resourceId: employment.id,
        });
        return this.answer(row.id, employment, partition, actor.actorId);
      }, SERIALIZABLE);
    } catch (error) {
      return mapEmploymentWriteError(error);
    }
  }

  private answer(
    id: string,
    employment: { id: string; organization_id: string },
    partition: StaffDataPartition,
    actorId: string,
  ) {
    return {
      id,
      employment_id: employment.id,
      organization_id: employment.organization_id,
      partition,
      acted_by: actorId,
    };
  }

  private async check(
    tx: EmploymentTx,
    actor: EmploymentActor,
    scope: ActorOrganizationScope,
    employmentId: string,
    partition: StaffDataPartition,
    dto: EmploymentPartitionWriteDto,
  ) {
    const employment = await loadScopedEmployment(
      tx,
      actor.tenantId,
      scope,
      employmentId,
    );
    await fenceEmploymentWrite(
      tx,
      actor,
      employment.organization_id,
      partitionWriteCapability(partition),
    );
    if (
      await isOwnStaffRecord(
        tx,
        actor.tenantId,
        [employment.staff_id],
        actor.actorId,
      )
    )
      throw ownCaseRefused();
    const { intent_id: intentId, ...input } = dto;
    const values = partitionValues(partition, input);
    const replay = await this.replayed(tx, actor, partition, intentId, {
      employmentId,
      values,
    });
    return { employment, values, replay };
  }

  /** The id of the row this intent already wrote, when it wrote exactly this. */
  private async replayed(
    tx: EmploymentTx,
    actor: EmploymentActor,
    partition: StaffDataPartition,
    intentId: string,
    asked: { employmentId: string; values: PartitionValues },
  ): Promise<string | null> {
    const [row] = await partitionDelegate(tx, partition).findMany({
      where: { tenant_id: actor.tenantId, intent_id: intentId },
      orderBy: [{ id: 'asc' }],
      select: {
        id: true,
        employment_id: true,
        actor_id: true,
        ...partitionSelect(partition),
      },
      take: 1,
    });
    if (!row) return null;
    const stored = fromColumns(partition, row, this.encryption);
    return replayOrRefuse(
      row,
      row.actor_id === actor.actorId &&
        row.employment_id === asked.employmentId &&
        Object.entries(asked.values).every(([key, v]) => stored[key] === v),
    ).id;
  }
}
