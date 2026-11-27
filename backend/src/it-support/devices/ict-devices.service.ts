import { Inject, Injectable } from '@nestjs/common';
import { AuditService } from '../../audit/audit.service';
import {
  ICT_GRANT_SOURCE,
  ICT_OPERATION,
  type IctGrantSource,
} from '../../common/capabilities/ict-support.capabilities';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  IctDeviceCustodyCorrectionDto,
  IctDeviceListQueryDto,
  IctDeviceRegisterDto,
} from './dto/ict-devices.dto';
import {
  correctCustodyAtomically,
  registerDeviceAtomically,
  replayCustodyIntent,
  replayRegisterIntent,
} from './ict-devices-custody.helper';
import { ictIntentConflict } from './ict-devices-errors';
import { ictSemanticDigest } from './ict-devices-projection.helper';
import {
  findScopedIctDevice,
  listIctCustodyEvents,
  listIctDevices,
} from './ict-devices-reads.helper';
import {
  type IctActor,
  assertCustodianInLeaf,
  requireWritableLeaf,
} from './ict-devices-scope.helper';

/**
 * BP-ICT-DEVICE-INVENTORY-001 (FR-011, US-20.2). Every query carries tenant AND
 * leaf organization_id (AND the resource id where one exists); Prisma runs as
 * service_role and bypasses RLS, so these predicates are the boundary.
 */
@Injectable()
export class IctDevicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(ICT_GRANT_SOURCE) private readonly grants: IctGrantSource,
  ) {}

  async listDevices(actor: IctActor, query: IctDeviceListQueryDto) {
    return listIctDevices(this.prisma, this.grants, actor, query);
  }

  async registerDevice(actor: IctActor, dto: IctDeviceRegisterDto) {
    const op = ICT_OPERATION.DEVICE_REGISTER;
    const leaf = await requireWritableLeaf(
      this.prisma,
      this.grants,
      actor,
      op,
      dto.organization_id,
    );
    const custodianId = dto.custodian_id ?? null;
    const location = dto.location ?? null;
    const digest = ictSemanticDigest(op.operationId, actor.actorId, {
      organization_id: leaf,
      asset_tag: dto.asset_tag,
      type: dto.type,
      status: dto.status,
      location,
      custodian_id: custodianId,
    });
    const replay = await replayRegisterIntent(
      this.prisma,
      actor.tenantId,
      leaf,
      dto.intent_id,
      digest,
    );
    if (replay) return replay;
    await assertCustodianInLeaf(
      this.prisma,
      actor.tenantId,
      leaf,
      custodianId,
      op.operationId,
    );
    const created = await registerDeviceAtomically(this.prisma, this.audit, {
      tenantId: actor.tenantId,
      actorId: actor.actorId,
      organizationId: leaf,
      intentId: dto.intent_id,
      digest,
      assetTag: dto.asset_tag,
      type: dto.type,
      status: dto.status,
      location,
      custodianId,
    });
    if (created) return created;
    // A concurrent twin committed the same intent first: return its outcome.
    const raced = await replayRegisterIntent(
      this.prisma,
      actor.tenantId,
      leaf,
      dto.intent_id,
      digest,
    );
    if (raced) return raced;
    throw ictIntentConflict(); // the intent id belongs to another leaf's request
  }

  async correctCustody(
    actor: IctActor,
    deviceId: string,
    dto: IctDeviceCustodyCorrectionDto,
  ) {
    const op = ICT_OPERATION.DEVICE_CORRECT;
    const device = await findScopedIctDevice(
      this.prisma,
      this.grants,
      actor,
      deviceId,
      op,
    );
    const digest = ictSemanticDigest(op.operationId, actor.actorId, {
      device_id: device.id,
      expected_version: dto.expected_version,
      to_custodian_id: dto.to_custodian_id,
      reason: dto.reason,
    });
    const replay = await replayCustodyIntent(
      this.prisma,
      actor.tenantId,
      device,
      dto.intent_id,
      digest,
    );
    if (replay) return replay;
    await assertCustodianInLeaf(
      this.prisma,
      actor.tenantId,
      device.organization_id,
      dto.to_custodian_id,
      op.operationId,
    );
    const changed = await correctCustodyAtomically(
      this.prisma,
      this.audit,
      device,
      {
        tenantId: actor.tenantId,
        actorId: actor.actorId,
        intentId: dto.intent_id,
        digest,
        expectedVersion: dto.expected_version,
        toCustodianId: dto.to_custodian_id,
        reason: dto.reason,
      },
    );
    if (changed) return changed;
    const raced = await replayCustodyIntent(
      this.prisma,
      actor.tenantId,
      device,
      dto.intent_id,
      digest,
    );
    if (raced) return raced;
    throw ictIntentConflict();
  }

  async listCustodyEvents(
    actor: IctActor,
    deviceId: string,
    query: IctDeviceListQueryDto,
  ) {
    const device = await findScopedIctDevice(
      this.prisma,
      this.grants,
      actor,
      deviceId,
      ICT_OPERATION.DEVICE_CUSTODY_LIST,
    );
    return listIctCustodyEvents(this.prisma, actor, device, query);
  }
}
