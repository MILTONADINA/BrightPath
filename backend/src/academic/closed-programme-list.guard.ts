import {
  CanActivate,
  ConflictException,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';

/**
 * Feature 02 STRUCT-PROG-008 (owner decision): the academic-programmes record is
 * the identity, so no route writes the older `programs` list. It stays readable.
 */
@Injectable()
export class ClosedProgrammeListGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { method } = context.switchToHttp().getRequest<{ method: string }>();
    if (method === 'GET' || method === 'HEAD') return true;
    throw Object.assign(
      new ConflictException({
        code: 'PROGRAMME_LIST_CLOSED',
        message:
          'This programme list is closed. Draft the programme under Programme drafting.',
      }),
      { provenNoEffect: true },
    );
  }
}
