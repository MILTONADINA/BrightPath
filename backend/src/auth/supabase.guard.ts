import { ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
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

    // For @Public routes, try to authenticate but don't block if it fails
    // This allows endpoints to optionally use user info if available
    if (isPublic) {
      try {
        // Try to authenticate - this populates request.user if successful
        await super.canActivate(context);
      } catch {
        // Auth failed, but that's OK for public routes - continue without user
      }
      return true;
    }

    // For non-public routes, authentication is required
    return super.canActivate(context) as Promise<boolean>;
  }
}
