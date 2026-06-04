import { ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from './public.decorator';

@Injectable()
export class SupabaseGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // For @Public routes, authentication is optional: a request with no
    // credentials is allowed through as anonymous (request.user stays
    // undefined). However, if a caller DOES supply an Authorization header we
    // must validate it — a present-but-invalid/expired token is a real auth
    // failure and the rejection is allowed to propagate. We never silently
    // accept a bad token as "anonymous".
    if (isPublic) {
      const req = context.switchToHttp().getRequest<Request>();
      if (!this.hasAuthorizationHeader(req)) {
        // No credentials supplied — allow anonymous access.
        return true;
      }
      // Credentials supplied — validate them; let failures propagate.
      return super.canActivate(context) as Promise<boolean>;
    }

    // For non-public routes, authentication is required
    return super.canActivate(context) as Promise<boolean>;
  }

  private hasAuthorizationHeader(req: Request | undefined): boolean {
    const header = req?.headers?.authorization;
    return typeof header === 'string' && header.trim().length > 0;
  }
}
