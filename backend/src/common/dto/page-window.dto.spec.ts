import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  PAGE_WINDOW_MAX_LIMIT,
  PAGE_WINDOW_MAX_PAGE,
  PageWindowQueryDto,
} from './page-window.dto';
import { PaginationQueryDto } from './pagination.dto';

const published = (property: 'page' | 'limit') =>
  Reflect.getMetadata(
    'swagger/apiModelProperties',
    PageWindowQueryDto.prototype,
    property,
  );

describe('PageWindowQueryDto OpenAPI contract', () => {
  it.each(['page', 'limit'] as const)(
    '%s is published as an integer so generated clients get int, not num',
    (property) => {
      expect(published(property)).toMatchObject({ type: 'integer' });
    },
  );

  it('publishes the caps the validators enforce', () => {
    expect(published('page')).toMatchObject({
      minimum: 1,
      maximum: PAGE_WINDOW_MAX_PAGE,
    });
    expect(published('limit')).toMatchObject({
      minimum: 1,
      maximum: PAGE_WINDOW_MAX_LIMIT,
    });
  });

  it('the validator rejects exactly what the published maximum excludes', async () => {
    const check = (page: number, limit: number) =>
      validate(plainToInstance(PageWindowQueryDto, { page, limit }));
    await expect(
      check(PAGE_WINDOW_MAX_PAGE, PAGE_WINDOW_MAX_LIMIT),
    ).resolves.toHaveLength(0);
    await expect(check(PAGE_WINDOW_MAX_PAGE + 1, 1)).resolves.toHaveLength(1);
    await expect(check(1, PAGE_WINDOW_MAX_LIMIT + 1)).resolves.toHaveLength(1);
  });
});

describe('PaginationQueryDto OpenAPI contract', () => {
  const published = (property: 'page' | 'limit') =>
    Reflect.getMetadata(
      'swagger/apiModelProperties',
      PaginationQueryDto.prototype,
      property,
    );

  it.each(['page', 'limit'] as const)('%s is an integer', (property) => {
    expect(published(property)).toMatchObject({ type: 'integer' });
  });

  it('page publishes the cap its validator enforces', () => {
    expect(published('page')).toMatchObject({
      maximum: PAGE_WINDOW_MAX_PAGE,
    });
  });
});
