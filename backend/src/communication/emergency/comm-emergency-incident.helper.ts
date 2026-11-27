import {
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import type {
  CommEmergencyIncidentResponseDto,
  CommEmergencyStepResponseDto,
} from '../dto/comm-emergency.dto';
import {
  MAX_EMERGENCY_STEPS,
  type EmergencyStepRow,
  type EmergencyViolation,
} from './comm-emergency-rules.helper';

/**
 * features/feature-09 FR-003. Reads one incident and its bounded step list. Every query
 * carries the tenant AND the school (organization) predicate: Prisma runs as
 * service_role and bypasses RLS.
 */
export type EmergencyTx = Pick<
  PrismaService,
  'comm_emergency_incidents' | 'comm_emergency_steps'
>;

export interface EmergencyIncidentRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  initiated_by: string;
  purpose_code: string;
  template_key: string | null;
  state: string;
  confirmations: number;
  exception_reason: string | null;
  after_action_ref: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface EmergencyIncident {
  incident: EmergencyIncidentRow;
  steps: EmergencyStepRow[];
}

export async function loadEmergencyIncident(
  tx: EmergencyTx,
  tenantId: string,
  organizationId: string,
  incidentId: string,
): Promise<EmergencyIncident | null> {
  const incident = (await tx.comm_emergency_incidents.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      id: incidentId,
    },
  })) as EmergencyIncidentRow | null;
  if (!incident) return null;
  const steps = (await tx.comm_emergency_steps.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      incident_id: incidentId,
    },
    orderBy: { seq: 'asc' },
    take: MAX_EMERGENCY_STEPS,
  })) as EmergencyStepRow[];
  return { incident, steps };
}

export function toIncidentResponse(
  row: EmergencyIncidentRow,
): CommEmergencyIncidentResponseDto {
  return {
    id: row.id,
    organization_id: row.organization_id,
    state: row.state,
    purpose_code: row.purpose_code,
    template_key: row.template_key,
    confirmations: row.confirmations,
    exception_reason: row.exception_reason,
    after_action_ref: row.after_action_ref,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

/** The step projection: no actor id, no recipient list, no reason text. */
export function toStepResponse(
  row: Pick<
    EmergencyStepRow,
    'id' | 'incident_id' | 'seq' | 'kind' | 'created_at'
  >,
  state: string,
): CommEmergencyStepResponseDto {
  return {
    id: row.id,
    incident_id: row.incident_id,
    seq: row.seq,
    kind: row.kind,
    state,
    created_at: row.created_at,
  };
}

export function violationException(v: EmergencyViolation): Error {
  if (v.status === 'forbidden') return new ForbiddenException(v.code);
  if (v.status === 'unprocessable')
    return new UnprocessableEntityException(v.code);
  return new ConflictException(v.code);
}

export function isUniqueViolation(err: unknown): boolean {
  return (err as { code?: string } | null)?.code === 'P2002';
}
