import { randomBytes } from 'node:crypto';
import { UnauthorizedException } from '@nestjs/common';

export type NativeSessionScope = {
  userId: string;
  tenantId: string | null;
  providerSessionId: string;
};
const UUID =
  '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';
export const NATIVE_CAPABILITY_PATTERN = new RegExp(
  `^(global|${UUID})\\.(${UUID})\\.(${UUID})\\.[A-Za-z0-9_-]{43}$`,
);

/** Scope is routing metadata, never authority until the WHOLE capability hash matches. */
export function issueNativeCapability(scope: NativeSessionScope): string {
  return `${scope.tenantId ?? 'global'}.${scope.userId}.${scope.providerSessionId}.${randomBytes(32).toString('base64url')}`;
}
export function nativeCapabilityScope(capability: string): NativeSessionScope {
  const match = NATIVE_CAPABILITY_PATTERN.exec(capability);
  if (!match) throw new UnauthorizedException('Native session denied');
  return {
    tenantId: match[1] === 'global' ? null : match[1],
    userId: match[2],
    providerSessionId: match[3],
  };
}
