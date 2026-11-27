import { requestFixture } from '../../test/request-fixture';
import { ForbiddenException } from '@nestjs/common';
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
 * from the JWT — a missing tenant claim is refused with 403 rather than reaching
 * the service unscoped, because Prisma runs as service_role and bypasses RLS.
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
        { user: { sub: 'u-tagged', tenant_id: 'tenant-tagged' } },
        pagination,
      );

      expect(result).toEqual(page(id));
      expect(options[handler]).toHaveBeenCalledTimes(1);
      expect(options[handler]).toHaveBeenCalledWith(
        'tenant-tagged',
        pagination,
        'u-tagged',
      );
    },
  );

  it.each(['classes', 'subjects', 'teachers'] as const)(
    '%s never borrows another tenant when the JWT carries no tenant claim',
    async (handler) => {
      options[handler].mockResolvedValueOnce(page('none'));

      await expect(
        Promise.resolve().then(() =>
          controller[handler]({ user: { sub: 'u-tagged' } }, query()),
        ),
      ).rejects.toThrow(ForbiddenException);

      expect(options[handler]).not.toHaveBeenCalled();
    },
  );

  it('classes refuses a request with no user at all', async () => {
    options.classes.mockResolvedValueOnce(page('none'));
    await expect(
      Promise.resolve().then(() =>
        controller.classes(requestFixture({}), query()),
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(options.classes).not.toHaveBeenCalled();
  });
});
