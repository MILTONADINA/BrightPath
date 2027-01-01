import {
  UnauthorizedException,
  ConflictException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { BffSessionCrypto } from '../auth/bff-session-crypto.helper';

export interface PreSchoolSession {
  id: string;
  stage: 'register' | 'registering' | 'confirm_email' | 'school_details';
  challenge_id: string | null;
  subject_id: string | null;
  revision: number;
  expires_at: Date;
}
export class SignupPreSchoolStore {
  constructor(
    private readonly db: Pick<PrismaService, '$queryRaw'>,
    private readonly crypto: BffSessionCrypto,
    private readonly policyVersion: string,
    private readonly maxAgeSeconds: number,
  ) {}
  async create() {
    const { handle, digest } = this.crypto.createHandle();
    const rows = await this.db.$queryRaw<PreSchoolSession[]>`
      INSERT INTO public.signup_pre_school_sessions (id,handle_hash,policy_version,stage,expires_at)
      SELECT ${randomUUID()}::uuid,${digest},version,'register',
        clock_timestamp()+LEAST(registration_ttl_seconds,${this.maxAgeSeconds})*interval '1 second'
      FROM public.self_signup_policies WHERE version=${this.policyVersion}
      RETURNING id,stage,challenge_id,subject_id,revision,expires_at`;
    if (rows.length !== 1)
      throw new ServiceUnavailableException('SELF_SIGNUP_POLICY_UNAVAILABLE');
    return { handle, session: rows[0] };
  }
  async read(handle: string): Promise<PreSchoolSession> {
    const rows = await this.db.$queryRaw<PreSchoolSession[]>`
      SELECT id,stage,challenge_id,subject_id,revision,expires_at FROM public.signup_pre_school_sessions
      WHERE handle_hash=${this.crypto.digestHandle(handle)} AND stage<>'consumed' AND expires_at>clock_timestamp()`;
    if (rows.length !== 1)
      throw new UnauthorizedException('SIGNUP_CUSTODY_UNAVAILABLE');
    return rows[0];
  }
  async claimRegistration(handle: string): Promise<PreSchoolSession> {
    const rows = await this.db.$queryRaw<PreSchoolSession[]>`
      UPDATE public.signup_pre_school_sessions SET stage='registering',revision=revision+1
      WHERE handle_hash=${this.crypto.digestHandle(handle)} AND stage='register' AND expires_at>clock_timestamp()
      RETURNING id,stage,challenge_id,subject_id,revision,expires_at`;
    if (rows.length !== 1)
      throw new ConflictException('SIGNUP_CUSTODY_CHANGED');
    return rows[0];
  }
  async registered(
    session: PreSchoolSession,
    challengeId: string | null,
  ): Promise<void> {
    const rows = await this.db.$queryRaw<Array<{ id: string }>>`
      UPDATE public.signup_pre_school_sessions SET stage=${challengeId ? 'confirm_email' : 'register'},
        challenge_id=${challengeId}::uuid,revision=revision+1
      WHERE id=${session.id}::uuid AND stage='registering' AND revision=${session.revision}
        AND expires_at>clock_timestamp() RETURNING id`;
    this.changed(rows);
  }
  async confirmed(session: PreSchoolSession, subjectId: string): Promise<void> {
    const rows = await this.db.$queryRaw<Array<{ id: string }>>`
      UPDATE public.signup_pre_school_sessions SET stage='school_details',subject_id=${subjectId}::uuid,revision=revision+1
      WHERE id=${session.id}::uuid AND stage='confirm_email' AND challenge_id=${session.challenge_id}::uuid
        AND revision=${session.revision} AND expires_at>clock_timestamp() RETURNING id`;
    this.changed(rows);
  }
  /** Called on the SAME connection as school creation and normal BFF creation. */
  async consume(
    tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
    session: PreSchoolSession,
  ): Promise<void> {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      UPDATE public.signup_pre_school_sessions SET stage='consumed',revision=revision+1
      WHERE id=${session.id}::uuid AND subject_id=${session.subject_id}::uuid AND stage='school_details'
        AND revision=${session.revision} AND expires_at>clock_timestamp() RETURNING id`;
    this.changed(rows);
  }
  private changed(rows: Array<{ id: string }>): void {
    if (rows.length !== 1)
      throw new ConflictException('SIGNUP_CUSTODY_CHANGED');
  }
}
