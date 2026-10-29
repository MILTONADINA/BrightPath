import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { LmsMaterialsCreateController } from './lms-materials-create.controller';
import { LmsMaterialsCreateService } from './lms-materials-create.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { CreateCourseMaterialDto } from './dto/create-course-material.dto';
import { requestDouble } from '../../test/support/request-double';
import { double } from '../../test/support/test-double';

describe('LmsMaterialsCreateController', () => {
  let controller: LmsMaterialsCreateController;
  const service = {
    create: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LmsMaterialsCreateController],
      providers: [{ provide: LmsMaterialsCreateService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(LmsMaterialsCreateController);
  });

  afterEach(() => jest.clearAllMocks());

  const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

  it('delegates create with the JWT subject and dto', async () => {
    service.create.mockResolvedValue({ id: 'm1' });
    const dto = { title: 'Notes', material_type: 'document' } as any;
    const out = await controller.create(dto, req);
    expect(service.create).toHaveBeenCalledWith('u1', 't1', dto, []);
    expect(out).toEqual({ id: 'm1' });
  });

  it('fails closed without an actor or tenant instead of reading req.user.sub raw', () => {
    const dto = { title: 'Notes', material_type: 'document' };
    expect(() =>
      controller.create(dto, requestDouble({ user: { tenant_id: 't1' } })),
    ).toThrow(UnauthorizedException);
    expect(() =>
      controller.create(dto, requestDouble({ user: { sub: 'u1' } })),
    ).toThrow(ForbiddenException);
    expect(service.create).not.toHaveBeenCalled();
  });

  it('INV-STORAGE-006: the retired multipart upload route is gone', () => {
    expect(
      double<Record<string, unknown>>(controller).uploadFile,
    ).toBeUndefined();
  });

  describe('CreateCourseMaterialDto (INV-STORAGE-006: file by opaque id only)', () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const validate = (body: unknown) =>
      pipe.transform(body, { type: 'body', metatype: CreateCourseMaterialDto });
    const base = { title: 'Notes', material_type: 'document' };

    it('accepts a v4 file_id and a separate external hyperlink', async () => {
      await expect(
        validate({
          ...base,
          file_id: 'a1b2c3d4-e5f6-4890-abcd-ef1234567890',
          external_url: 'https://www.youtube.com/watch?v=x',
        }),
      ).resolves.toMatchObject({
        file_id: 'a1b2c3d4-e5f6-4890-abcd-ef1234567890',
      });
    });

    it.each([
      ['a client-supplied file_url', { file_url: 't1/documents/victim.pdf' }],
      ['a storage path as file_id', { file_id: 't1/document/2026/x.pdf' }],
      ['a malformed file_id', { file_id: 'not-a-uuid' }],
    ])('rejects %s', async (_label, extra) => {
      await expect(validate({ ...base, ...extra })).rejects.toThrow();
    });
  });
});
