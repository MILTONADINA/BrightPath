import { DocumentsManagerService } from './documents-manager.service';
import type { ListDocumentsQueryDto } from './dto/list-documents-query.dto';
import type { PrismaService } from '../prisma/prisma.service';
import type { SupabaseService } from '../supabase/supabase.service';

/**
 * FR-012 (BPB-API-COHORT-EXPORT, BP-EXPORT-DOWNLOAD-001): list and get
 * responses are metadata only. They carry no byte URL and no download
 * capability; bytes leave only through the signed-URL mint, which the V1 route
 * refuses (bb75a6a37). This spec runs the real service over a mocked client.
 */

const TENANT = '00000000-0000-4000-8000-0000000000b1';
const USER = '00000000-0000-4000-8000-0000000000a1';
const DOC = '00000000-0000-4000-8000-0000000000d1';
const RAW_URL =
  'https://example.supabase.co/storage/v1/object/public/documents/tenant-1/report.pdf';

const row = {
  id: DOC,
  tenant_id: TENANT,
  title: 'Report',
  description: null,
  file_name: 'report.pdf',
  file_url: RAW_URL,
  file_size: BigInt(10),
  file_type: 'application/pdf',
  category: 'report',
  uploaded_by: USER,
  access_level: 'staff',
  related_entity_type: null,
  related_entity_id: null,
  created_at: new Date('2026-11-10T09:00:00Z'),
  updated_at: new Date('2026-11-10T09:00:00Z'),
};

function build() {
  const prisma = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
    },
    documents: {
      findMany: jest.fn().mockResolvedValue([row]),
      count: jest.fn().mockResolvedValue(1),
      findFirst: jest.fn().mockResolvedValue(row),
    },
    $executeRaw: jest.fn().mockResolvedValue(1),
  };
  const supabase = { getClient: jest.fn() };
  const service = new DocumentsManagerService(
    prisma as never,
    supabase as never,
  );
  return { prisma, supabase, service };
}

/** Every string anywhere in the response, serialized, must be free of a byte URL. */
function expectNoByteUrlOrCapability(response: unknown) {
  const serialized = JSON.stringify(response);
  expect(serialized).not.toContain(RAW_URL);
  expect(serialized).not.toContain('/storage/v1/');
  expect(serialized).not.toMatch(/signed|token=|capability/i);
}

describe('FR-012 list and get responses are metadata only', () => {
  it('FR-012 list returns metadata with an empty file_url and no byte URL or capability', async () => {
    const { service, supabase } = build();

    const page = await service.list(
      USER,
      ['admin'],
      {} as ListDocumentsQueryDto,
    );

    expect(page.items).toHaveLength(1);
    expect(page.items[0].file_url).toBe('');
    expect(page.items[0].file_name).toBe('report.pdf');
    expectNoByteUrlOrCapability(page);
    // A read never reaches the signing client, so no capability can be minted.
    expect(supabase.getClient).not.toHaveBeenCalled();
  });

  it('FR-012 get returns metadata with an empty file_url and no byte URL or capability', async () => {
    const { service, supabase } = build();

    const dto = await service.getById(USER, DOC, ['admin']);

    expect(dto.id).toBe(DOC);
    expect(dto.file_url).toBe('');
    expectNoByteUrlOrCapability(dto);
    expect(supabase.getClient).not.toHaveBeenCalled();
  });
});
