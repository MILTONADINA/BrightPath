/**
 * The route door of the university records: the named person of the family at
 * the school the request names, and a second factor for every write. The
 * writing transaction reads all of it again.
 */
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service';
import { sessionSecondFactorProven } from '../university-authorization-context.helper';
import {
  denyRecords,
  isNamedFor,
  stepUpRecords,
  type RecordRequest,
} from './records.authority';
import { isRecordFamily, RECORD_FAMILIES } from './records.families';
import { namedSchools } from './records.schools.helper';

const ANY_FAMILY = 'university-records:any-family';

/** The school list: a nomination for any of the four families opens it. */
export const AnyRecordFamily = () => SetMetadata(ANY_FAMILY, true);

@Injectable()
export class UniversityRecordsGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RecordRequest>();
    const actor = request.user?.sub;
    if (!actor || !request.user?.tenant_id) denyRecords();
    if (this.reflector.get<boolean>(ANY_FAMILY, context.getHandler())) {
      const schools = await namedSchools(
        this.prisma,
        request.user,
        RECORD_FAMILIES,
      );
      return schools.length > 0 || denyRecords();
    }
    const source = request.method === 'GET' ? request.query : request.body;
    const school = source?.organization_id;
    const family = source?.family;
    if (typeof school !== 'string' || !isRecordFamily(family)) denyRecords();
    if (!(await isNamedFor(this.prisma, request.user, school, family)))
      denyRecords();
    if (
      request.method !== 'GET' &&
      !sessionSecondFactorProven(request as never, actor)
    )
      stepUpRecords();
    return true;
  }
}
