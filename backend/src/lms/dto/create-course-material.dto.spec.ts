import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { CreateCourseMaterialDto } from './create-course-material.dto';

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});
const run = (body: object) =>
  pipe.transform(body, { type: 'body', metatype: CreateCourseMaterialDto });

describe('CreateCourseMaterialDto server-owned fields', () => {
  const base = { title: 'Notes', material_type: 'document' };
  const id = '11111111-1111-4111-8111-111111111111';

  it('accepts a body without server-owned fields', async () => {
    await expect(run(base)).resolves.toMatchObject({ title: 'Notes' });
  });

  it.each(['organization_id', 'uploaded_by', 'tenant_id'])(
    'rejects a client-supplied %s (it is not part of the contract)',
    async (field) => {
      await expect(run({ ...base, [field]: id })).rejects.toThrow(
        BadRequestException,
      );
    },
  );
});
