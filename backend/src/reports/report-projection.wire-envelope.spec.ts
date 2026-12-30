import { lastValueFrom, of } from 'rxjs';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import type { PrismaService } from '../prisma/prisma.service';
import { ReportProjectionModule } from './report-projection.module';
import { clearReportProjectionsForTest } from './report-projection.registry';
import { ReportProjectionService } from './report-projection.service';

/**
 * Staging record 2026-11-29, F2 (BP-REPORT-VIEW-001): the journey read
 * `report.version` from the raw HTTP body and got undefined although
 * migration 20261128200000 put version 1 in force. The real service already
 * returns `version` (BP-REPORT-VIEW-001.attendance-daily.spec.ts); what the
 * wire carries is the global ResponseInterceptor envelope
 * `{ success, data, meta }`, and the portal client unwraps exactly that one
 * level. This spec pins the wire shape a raw HTTP reader must expect, so a
 * journey cannot read the report one level too high again.
 */
type Row = Record<string, unknown>;

const emptyTable = () => ({ findMany: jest.fn(() => Promise.resolve([])) });

function prismaWithVersionOne(): PrismaService {
  const version: Row = {
    projection: 'attendance-daily',
    version: '1',
    rule_version: 'attendance-daily-r1',
    effective_from: new Date('2026-11-28T00:00:00Z'),
  };
  const prisma = {
    report_projection_versions: {
      findFirst: jest.fn(() => Promise.resolve(version)),
    },
    tenants: {
      findUnique: jest.fn(() =>
        Promise.resolve({ timezone: 'Africa/Nairobi' }),
      ),
    },
    attendance_sessions: emptyTable(),
    attendance_session_marks: emptyTable(),
    attendance_commits: emptyTable(),
    attendance_commit_marks: emptyTable(),
    attendance_corrections: emptyTable(),
  };
  return prisma as never;
}

async function wireBodyOf(handled: unknown): Promise<Record<string, unknown>> {
  const context = {
    getHandler: () => ReportProjectionService.prototype.view,
    switchToHttp: () => ({
      getRequest: () => ({ method: 'GET', headers: {} }),
      getResponse: () => ({ statusCode: 200 }),
    }),
  };
  const body = await lastValueFrom(
    new ResponseInterceptor<unknown>().intercept(context as never, {
      handle: () => of(handled),
    }),
  );
  return JSON.parse(JSON.stringify(body)) as Record<string, unknown>;
}

describe('BP-REPORT-VIEW-001 F2: the wire body of GET /reports/attendance-daily', () => {
  afterEach(() => clearReportProjectionsForTest());

  it('BP-REPORT-VIEW-001: version 1 is in the report; on the wire it sits in the envelope `data`, not at the top level', async () => {
    new ReportProjectionModule().onModuleInit();
    const report = await new ReportProjectionService(
      prismaWithVersionOne(),
    ).view(
      {
        principalId: 'admin-1',
        tenantId: 't-a',
        organizationIds: ['school-a'],
        capabilities: ['report.view.attendance-daily'],
        resourceAuthorities: [],
      },
      'attendance-daily',
      { limit: 25 },
    );
    const wire = await wireBodyOf(report);

    expect(wire.success).toBe(true);
    expect(wire.version).toBeUndefined();
    const data = wire.data as { version?: string; rule_version?: string };
    expect(data.version).toBe('1');
    expect(data.rule_version).toBe('attendance-daily-r1');
  });
});
