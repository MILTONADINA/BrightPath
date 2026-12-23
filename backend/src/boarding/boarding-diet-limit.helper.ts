import type { PrismaService } from '../prisma/prisma.service';
import type {
  DeclareDietLimitDto,
  ListDietLimitsQueryDto,
} from './dto/boarding-diet-limit.dto';

export function declareDietLimit(
  _prisma: PrismaService,
  _tenantId: string,
  _actorId: string,
  _input: DeclareDietLimitDto,
): Promise<never> {
  return Promise.reject(new Error('not implemented'));
}

export function listDietLimits(
  _prisma: PrismaService,
  _tenantId: string,
  _actorId: string,
  _query: ListDietLimitsQueryDto,
): Promise<never> {
  return Promise.reject(new Error('not implemented'));
}

export function withdrawDietLimit(
  _prisma: PrismaService,
  _tenantId: string,
  _actorId: string,
  _id: string,
): Promise<never> {
  return Promise.reject(new Error('not implemented'));
}
