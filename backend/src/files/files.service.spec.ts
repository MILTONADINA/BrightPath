import { Test, TestingModule } from '@nestjs/testing';
import { FilesService } from './files.service';
import { SupabaseService } from '../supabase/supabase.service';

describe('FilesService', () => {
  let service: FilesService;

  const mockSupabaseService = {
    getClient: jest.fn().mockReturnValue({
      storage: {
        from: jest.fn().mockReturnValue({
          createSignedUploadUrl: jest.fn().mockResolvedValue({ data: { signedUrl: 'https://example.com/upload', token: 'tok' }, error: null }),
          createSignedUrl: jest.fn().mockResolvedValue({ data: { signedUrl: 'https://example.com/download' }, error: null }),
          remove: jest.fn().mockResolvedValue({ data: null, error: null }),
        }),
      },
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FilesService,
        { provide: SupabaseService, useValue: mockSupabaseService },
      ],
    }).compile();

    service = module.get<FilesService>(FilesService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
