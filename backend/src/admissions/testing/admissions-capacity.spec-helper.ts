import { Test } from '@nestjs/testing';
import { later } from './admissions-later';
import { Request } from 'express';
import { AuditService } from '../../audit/audit.service';
import { UserRole } from '../../auth/roles.decorator';
import { DomainException } from '../../common/errors/domain.exception';
import { PrismaService } from '../../prisma/prisma.service';
import { AdmissionsCapacityController } from '../admissions-capacity.controller';
import { AdmissionsCapacityService } from '../admissions-capacity.service';
import { capacityReservationsDelegate } from './admissions-capacity-test-double';
import { outboxDelegate } from './admissions-outbox-test-double';
import { AdmissionsReleaseGuard } from '../admissions-release.guard';
import {
  admissionsScopeProviders,
  userRolesDouble,
} from './admissions-scope-test-double';
import { ReserveCapacityDto } from '../dto/reserve-capacity.dto';

// Shared harness for the capacity specs (FR-005, FR-021): the real controller and
// service over an in-memory Prisma double. Not a spec file; it declares no tests.

export const TENANT = '10000000-0000-0000-0000-00000000f005';
export const SCHOOL = '20000000-0000-0000-0000-00000000f005';
export const OTHER_SCHOOL = '20000000-0000-0000-0000-00000000f006';
export const PROGRAMME = '80000000-0000-0000-0000-00000000f005';
export const PERIOD = '90000000-0000-0000-0000-00000000f005';
export const ACTOR = '50000000-0000-0000-0000-00000000f005';
export const EXPIRES_AT = new Date('2026-12-15T12:00:00Z');
export const offerId = (n: number) => `70000000-0000-0000-0000-0000000f00${n}`;

type Row = Record<string, unknown>;

export interface Seed {
  outboxFails?: boolean;
  capacity?: number | null;
  offers?: number;
  offerState?: string;
  auditFails?: boolean;
}

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, value]) => row[key] === value);
}

function createDouble(seed: Seed) {
  const tables: Record<string, Row[]> = {
    admission_offers: Array.from({ length: seed.offers ?? 1 }, (_, index) => ({
      id: offerId(index + 1),
      tenant_id: TENANT,
      organization_id: SCHOOL,
      application_id: `30000000-0000-0000-0000-0000000f00${index + 1}`,
      offer_state: seed.offerState ?? 'ISSUED',
      expires_at: EXPIRES_AT,
    })),
    admission_capacity_versions:
      seed.capacity === null
        ? []
        : [
            {
              id: 'capacity-v1',
              tenant_id: TENANT,
              organization_id: SCHOOL,
              programme_id: PROGRAMME,
              period_id: PERIOD,
              version: 1,
              capacity: 99,
            },
            {
              id: 'capacity-v2',
              tenant_id: TENANT,
              organization_id: SCHOOL,
              programme_id: PROGRAMME,
              period_id: PERIOD,
              version: 2,
              capacity: seed.capacity ?? 1,
            },
          ],
    admission_capacity_reservations: [],
    admission_outbox: [],
  };
  const prisma = {
    $queryRaw: jest.fn(
      (_sql: TemplateStringsArray, _tenant: string, _school: string) =>
        Promise.resolve([{ id: SCHOOL }]),
    ),
    admission_outbox: seed.outboxFails
      ? {
          ...outboxDelegate(() => tables.admission_outbox),
          create: () => Promise.reject(new Error('outbox unavailable')),
        }
      : outboxDelegate(() => tables.admission_outbox),
    user_roles: userRolesDouble(TENANT, [
      { role: UserRole.REGISTRAR, organization_id: SCHOOL },
    ]),
    admission_offers: {
      findFirst: (args: { where?: Row }) =>
        later(
          () =>
            tables.admission_offers.find((row) => matches(row, args.where)) ??
            null,
        ),
    },
    admission_capacity_versions: {
      findFirst: (args: { where?: Row }) =>
        later(
          () =>
            tables.admission_capacity_versions
              .filter((row) => matches(row, args.where))
              .sort((a, b) => Number(b.version) - Number(a.version))[0] ?? null,
        ),
    },
    admission_capacity_reservations: capacityReservationsDelegate(
      () => tables.admission_capacity_reservations,
    ),
    // A transaction undoes only the rows it created, so a concurrent winner's
    // committed row survives the loser's rollback.
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
      const created: Row[] = [];
      const tx = {
        ...prisma,
        admission_capacity_reservations: {
          ...prisma.admission_capacity_reservations,
          create: async (args: { data: Row }) => {
            const row =
              await prisma.admission_capacity_reservations.create(args);
            created.push(row);
            return row;
          },
        },
        admission_outbox: {
          ...prisma.admission_outbox,
          create: async (args: { data: Row }) => {
            const row = await prisma.admission_outbox.create(args);
            created.push(row);
            return row;
          },
        },
      };
      try {
        return await fn(tx);
      } catch (error) {
        tables.admission_capacity_reservations =
          tables.admission_capacity_reservations.filter(
            (row) => !created.includes(row),
          );
        tables.admission_outbox = tables.admission_outbox.filter(
          (row) => !created.includes(row),
        );
        throw error;
      }
    },
  };
  return { prisma, tables };
}

export async function build(seed: Seed = {}) {
  const double = createDouble(seed);
  const audit = {
    logAwait: jest
      .fn()
      .mockImplementation(() =>
        seed.auditFails
          ? Promise.reject(new Error('audit unavailable'))
          : Promise.resolve(undefined),
      ),
  };
  const moduleRef = await Test.createTestingModule({
    controllers: [AdmissionsCapacityController],
    providers: [
      AdmissionsCapacityService,
      AdmissionsReleaseGuard,
      { provide: PrismaService, useValue: double.prisma },
      ...admissionsScopeProviders(double.prisma),
      { provide: AuditService, useValue: audit },
    ],
  }).compile();
  return {
    controller: moduleRef.get(AdmissionsCapacityController),
    double,
    audit,
  };
}

export function dto(
  overrides: Partial<ReserveCapacityDto> = {},
): ReserveCapacityDto {
  return Object.assign(new ReserveCapacityDto(), {
    intent_id: 'intent-capacity-f005-01',
    organization_id: SCHOOL,
    programme_id: PROGRAMME,
    period_id: PERIOD,
    ...overrides,
  });
}

export function requestAs(tenantId: string): Request {
  return { user: { sub: ACTOR, tenant_id: tenantId } } as Request;
}

export function codeOf(error: unknown): string | undefined {
  return error instanceof DomainException ? error.code : undefined;
}
