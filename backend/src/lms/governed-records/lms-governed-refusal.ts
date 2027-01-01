import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

/**
 * Every refusal here is raised before the transaction's first write, so it
 * carries the proven-no-effect marker: the same intent runs again once the
 * cause is gone. Never throw one of these after a write.
 */
const proven = <T extends Error>(error: T): T =>
  Object.assign(error, { provenNoEffect: true as const });

export function refuse(code: string): never {
  throw proven(new ConflictException({ code }));
}

export function deny(code: string): never {
  throw proven(new ForbiddenException({ code }));
}

export function missing(): never {
  throw proven(new NotFoundException());
}
