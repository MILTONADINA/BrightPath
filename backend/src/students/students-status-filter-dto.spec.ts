import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ListEnrollmentsQueryDto } from '../enrollments/dto/list-enrollments-query.dto';
import { ListStudentsQueryDto } from './dto/list-students-query.dto';

const invalid = async (Dto: new () => object, plain: Record<string, unknown>) =>
  (await validate(plainToInstance(Dto, plain))).map((e) => e.property);

describe('status filters are closed enums, not free text (finding 6)', () => {
  it.each(['active', 'inactive', 'enrolled', 'graduated', 'suspended'])(
    'GET /students accepts status=%s',
    async (status) => {
      await expect(invalid(ListStudentsQueryDto, { status })).resolves.toEqual(
        [],
      );
    },
  );

  it('GET /students rejects an arbitrary status string', async () => {
    await expect(
      invalid(ListStudentsQueryDto, { status: "x' OR '1'='1" }),
    ).resolves.toContain('status');
  });

  it.each(['enrolled', 'active', 'pending', 'withdrawn', 'completed'])(
    'GET /enrollments accepts status=%s',
    async (status) => {
      await expect(
        invalid(ListEnrollmentsQueryDto, { status }),
      ).resolves.toEqual([]);
    },
  );

  it('GET /enrollments rejects an arbitrary status string', async () => {
    await expect(
      invalid(ListEnrollmentsQueryDto, { status: 'bogus' }),
    ).resolves.toContain('status');
  });
});
