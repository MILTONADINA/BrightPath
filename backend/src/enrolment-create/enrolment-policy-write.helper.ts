import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PublishEnrolmentPolicyDto } from './dto/publish-enrolment-policy.dto';
import { policyIntentReused } from './enrolment-policy-helper';

/** Runs the database publish function, which validates the draft and supersedes the prior version. */
export async function callPublishFunction(
  tx: Prisma.TransactionClient,
  tenantId: string,
  dto: PublishEnrolmentPolicyDto,
  versionId: string,
  actorId: string,
): Promise<void> {
  try {
    await tx.$executeRaw(
      Prisma.sql`SELECT public.enrolment_prerequisite_policy_publish(${tenantId}::uuid, ${dto.organization_id}::uuid, ${versionId}::uuid, ${actorId}::uuid, ${dto.intent_id}::uuid)`,
    );
  } catch (error) {
    if (error instanceof Error && error.message.includes('enrolment.policy_')) {
      throw new ConflictException({
        code: 'ENROLMENT_POLICY_NOT_PUBLISHABLE',
        message: 'The draft policy cannot be published as configured',
      });
    }
    throw error;
  }
}

/** A unique violation here is a concurrent draft with the same intent that won the race. */
export function mapPolicyWriteError(error: unknown): unknown {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  ) {
    return policyIntentReused();
  }
  return error;
}
