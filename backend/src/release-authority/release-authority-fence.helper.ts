/**
 * Review F7 (INV-AUTHZ-043): fence primitives for admitted requests.
 *
 * admitEffectOnFence — called inside the business transaction of an admitted
 * mutation. It reads the target fence FOR SHARE, so a concurrent transition
 * (which updates the fence row) waits until this transaction ends; the effect
 * then commits only if the generation it was admitted under is still current,
 * otherwise the whole transaction rolls back. A committed effect is therefore
 * never "discarded" afterwards with a 503.
 *
 * boundedStreamable — a StreamableFile result is served only under the
 * operation's declared stream bound; the stream errors (and the response is
 * aborted) once the declared byte ceiling is exceeded.
 */
import { StreamableFile } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { Transform, type TransformCallback } from 'stream';
import { releaseAuthorityUnavailable } from '../common/guards/release-admission.guard';
import type { ReleaseAuthorityAdmission } from './release-authority-gate.helper';

export async function admitEffectOnFence(
  tx: Prisma.TransactionClient,
  admission: ReleaseAuthorityAdmission | undefined,
): Promise<void> {
  if (
    !admission ||
    typeof admission.manifest_digest !== 'string' ||
    !admission.manifest_digest ||
    typeof admission.target_key !== 'string' ||
    !admission.target_key ||
    typeof admission.operation_id !== 'string' ||
    !admission.operation_id ||
    typeof admission.generation !== 'bigint' ||
    admission.generation < 0n
  )
    throw releaseAuthorityUnavailable();
  const rows = await tx.$queryRaw<{ generation: bigint }[]>`
    SELECT generation FROM public.release_authority_fences
    WHERE target_key = ${admission.target_key} FOR SHARE`;
  if (rows.length !== 1 || rows[0].generation !== admission.generation)
    throw releaseAuthorityUnavailable();
}

export function boundedStreamable(
  file: StreamableFile,
  bound: { max_bytes: number; chunk_bytes: number },
): StreamableFile {
  if (
    !Number.isSafeInteger(bound.max_bytes) ||
    bound.max_bytes <= 0 ||
    !Number.isSafeInteger(bound.chunk_bytes) ||
    bound.chunk_bytes <= 0
  ) {
    file.getStream().destroy();
    throw releaseAuthorityUnavailable();
  }
  let seen = 0;
  const limiter = new Transform({
    highWaterMark: bound.chunk_bytes,
    transform(chunk: Buffer, _enc: BufferEncoding, done: TransformCallback) {
      seen += chunk.length;
      if (seen > bound.max_bytes)
        done(new Error('RELEASE_AUTHORITY_STREAM_BOUND_EXCEEDED'));
      else done(null, chunk);
    },
  });
  const source = file.getStream();
  source.on('error', (e) => limiter.destroy(e));
  limiter.on('close', () => {
    source.unpipe(limiter);
    source.destroy();
  });
  return new StreamableFile(source.pipe(limiter), file.options);
}
