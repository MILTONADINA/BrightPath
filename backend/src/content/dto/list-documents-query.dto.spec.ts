import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ListDocumentsQueryDto } from './list-documents-query.dto';

describe('ListDocumentsQueryDto', () => {
  it('transforms and accepts the published collection filters', async () => {
    const dto = plainToInstance(ListDocumentsQueryDto, {
      page: '2',
      limit: '100',
      documentType: 'academic',
      relatedEntityType: 'student',
      relatedEntityId: '8b8705cf-f30c-46d4-941b-bad4462ad155',
      search: 'annual report',
    });
    await expect(validate(dto)).resolves.toEqual([]);
    expect(dto).toMatchObject({ page: 2, limit: 100 });
  });

  it.each([
    { page: '0' },
    { limit: '0' },
    { limit: '101' },
    { documentType: 'secret' },
    { relatedEntityId: 'not-a-uuid' },
    { search: 'x'.repeat(201) },
  ])('rejects invalid query input %#', async (input) => {
    const errors = await validate(
      plainToInstance(ListDocumentsQueryDto, input),
    );
    expect(errors.length).toBeGreaterThan(0);
  });
});
