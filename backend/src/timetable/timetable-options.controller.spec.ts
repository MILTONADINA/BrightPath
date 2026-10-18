import { Test, TestingModule } from '@nestjs/testing';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { TimetableOptionsController } from './timetable-options.controller';
import { TimetableOptionsService } from './timetable-options.service';

const page = (id: string) => ({
  data: [{ id }],
  meta: { total: 1, limit: 25, hasMore: false, nextCursor: null },
});

/**
 * Option pickers behind the timetable editor. Each handler resolves the tenant
 * from the JWT — a missing tenant claim must degrade to an empty tenant id (which
 * matches no rows) rather than reaching the service unscoped, because Prisma runs
 * as service_role and bypasses RLS.
 */
describe('TimetableOptionsController', () => {
  let controller: TimetableOptionsController;
  let options: {
    classes: jest.Mock;
    subjects: jest.Mock;
    teachers: jest.Mock;
  };

  const query = (over: Partial<PaginationQueryDto> = {}): PaginationQueryDto =>
    ({ limit: 25, sort: 'created_at:desc', ...over }) as PaginationQueryDto;

  beforeEach(async () => {
    options = {
      classes: jest.fn(),
      subjects: jest.fn(),
      teachers: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TimetableOptionsController],
      providers: [{ provide: TimetableOptionsService, useValue: options }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<TimetableOptionsController>(
      TimetableOptionsController,
    );
  });

  it.each([
    ['classes', 'class-tagged'],
    ['subjects', 'subject-tagged'],
    ['teachers', 'staff-tagged'],
  ] as const)(
    '%s returns the tenant-scoped page for the caller tenant',
    async (handler, id) => {
      options[handler].mockResolvedValueOnce(page(id));
      const pagination = query({ after: 'cursor-tagged' });

      const result = await controller[handler](
        { user: { tenant_id: 'tenant-tagged' } } as any,
        pagination,
      );

      expect(result).toEqual(page(id));
      expect(options[handler]).toHaveBeenCalledTimes(1);
      expect(options[handler]).toHaveBeenCalledWith(
        'tenant-tagged',
        pagination,
        '',
      );
    },
  );

  it.each(['classes', 'subjects', 'teachers'] as const)(
    '%s never borrows another tenant when the JWT carries no tenant claim',
    async (handler) => {
      options[handler].mockResolvedValueOnce(page('none'));

      await controller[handler]({ user: { sub: 'u-tagged' } } as any, query());

      expect(options[handler]).toHaveBeenCalledWith('', query(), 'u-tagged');
    },
  );

  it('classes falls back to an empty tenant on a request with no user at all', async () => {
    options.classes.mockResolvedValueOnce(page('none'));

    await controller.classes({} as any, query());

    expect(options.classes).toHaveBeenCalledWith('', query(), '');
  });
});
