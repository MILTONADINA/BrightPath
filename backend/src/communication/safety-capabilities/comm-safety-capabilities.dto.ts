import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';
import type { CommunicationCapability } from '../../common/capabilities/communication.capabilities';
import type { CommEmergencyOperation } from '../emergency/comm-emergency-admission';

/**
 * features/feature-09 FR-027. The communication safety capabilities the portal's
 * screens ask about, grouped by the scope their operation asks the grant source
 * at. A group is a fact about the operation, not about the caller.
 */

/** FR-024.e: answered by being able to message at the session's acting school. */
export const PARTICIPANT_SAFETY_CAPABILITIES = [
  'communication.block',
  'communication.report',
  'communication.preference.set',
] as const satisfies readonly CommunicationCapability[];

/** FR-024.b: held at any school; the operation then asks at the case's. */
export const MODERATION_SAFETY_CAPABILITIES = [
  'communication.moderation.view',
  'communication.moderation.triage',
  'communication.moderation.decide',
  'communication.moderation.appeal.resolve',
  'communication.moderation.restrict',
  'communication.moderation.restore',
] as const satisfies readonly CommunicationCapability[];

/** The operation asks the grant source at one named school. */
export const SCHOOL_SAFETY_CAPABILITIES = [
  'communication.outbox.read',
] as const satisfies readonly CommunicationCapability[];

/** School-scoped, and release admission of the operation is asked first. */
export const EMERGENCY_SAFETY_CAPABILITIES = [
  'communication.emergency.initiate',
  'communication.emergency.confirm',
  'communication.emergency.exception',
  'communication.emergency.escalate',
  'communication.emergency.cancel',
  'communication.emergency.close',
] as const satisfies readonly (CommunicationCapability &
  CommEmergencyOperation)[];

export const COMM_SAFETY_CAPABILITIES = [
  ...PARTICIPANT_SAFETY_CAPABILITIES,
  ...MODERATION_SAFETY_CAPABILITIES,
  ...SCHOOL_SAFETY_CAPABILITIES,
  ...EMERGENCY_SAFETY_CAPABILITIES,
] as const;

export type CommSafetyCapability = (typeof COMM_SAFETY_CAPABILITIES)[number];

export class CommSafetyCapabilitiesQueryDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'The school the school-scoped capabilities are asked at. Without it they are undetermined.',
  })
  @IsOptional()
  @IsUUID()
  organization_id?: string;
}

export class CommSafetyCapabilitiesResponseDto {
  @ApiProperty({
    enum: COMM_SAFETY_CAPABILITIES,
    isArray: true,
    description: 'Capabilities the server would currently grant the caller.',
  })
  capabilities!: CommSafetyCapability[];

  @ApiProperty({
    enum: COMM_SAFETY_CAPABILITIES,
    isArray: true,
    description:
      'Capabilities the server could not determine; never to be read as granted or as refused.',
  })
  undetermined!: CommSafetyCapability[];
}
