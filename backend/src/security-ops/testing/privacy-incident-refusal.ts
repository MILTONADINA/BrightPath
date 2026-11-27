import type { DomainException } from '../../common/errors/domain.exception';

export interface RefusalBody {
  code: string;
  message: string;
  details: {
    refusal?: string;
    unresolvedItems?: string[];
    reason?: string;
  } | null;
}

/** Awaits a promise that must refuse and returns the typed error body. */
export async function refusalOf(p: Promise<unknown>): Promise<RefusalBody> {
  try {
    await p;
  } catch (e) {
    return (e as DomainException).getResponse() as RefusalBody;
  }
  throw new Error('expected a refusal');
}
