import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from './public.decorator';
import {
  nativeDenied,
  nativeRevocationRefused,
} from './native-session.service';

export function assertNativeChannel(
  headers: Record<string, string | string[] | undefined>,
  capabilityOnly: boolean,
): string | null {
  // A @Public capability route has no authentication scheme to challenge: an
  // ambiguous channel or a refused capability is a typed 400, so the published
  // contract never has to document a 401 the operation cannot own.
  const refuse = capabilityOnly ? nativeRevocationRefused : nativeDenied;
  if (headers.cookie !== undefined) throw refuse();
  if (capabilityOnly) {
    if (headers.authorization !== undefined) throw nativeRevocationRefused();
    return null;
  }
  const token =
    typeof headers.authorization === 'string'
      ? /^Bearer ([^\s]+)$/i.exec(headers.authorization)?.[1]
      : null;
  if (!token) throw nativeDenied();
  return token;
}

@Injectable()
export class NativeSessionChannelGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const capabilityOnly = this.reflector.getAllAndOverride<boolean>(
      IS_PUBLIC_KEY,
      [context.getHandler(), context.getClass()],
    );
    assertNativeChannel(request.headers, capabilityOnly === true);
    return true;
  }
}
