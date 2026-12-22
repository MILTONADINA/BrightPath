/**
 * INV-CONTRACT-011: MaterialDownloadQueryDto is a declared "accepts no keys"
 * DTO. It is safe only because the application's real global ValidationPipe
 * (whitelist + forbidNonWhitelisted) rejects every supplied query key. This
 * spec drives the pipe that configureApp() actually installs, so weakening that
 * pipe (or replacing the DTO with an unvalidated type) fails here.
 */
import type {
  ArgumentMetadata,
  INestApplication,
  PipeTransform,
} from '@nestjs/common';
import { configureApp } from '../../app-setup';
import { MaterialDownloadQueryDto } from './material-download-query.dto';

function installedPipe(): PipeTransform {
  const useGlobalPipes = jest.fn();
  const app = {
    getHttpAdapter: () => ({ getInstance: () => ({ set: jest.fn() }) }),
    use: jest.fn(),
    useGlobalInterceptors: jest.fn(),
    useGlobalPipes,
    setGlobalPrefix: jest.fn(),
    enableCors: jest.fn(),
  } as unknown as INestApplication;
  configureApp(app, { skipCors: true });
  expect(useGlobalPipes).toHaveBeenCalledTimes(1);
  return useGlobalPipes.mock.calls[0][0] as PipeTransform;
}

// Feature 53 FR-002/FR-007: the installed BrightPathValidationPipe answers an
// unknown key with the typed 400 VALIDATION.FIELD.UNKNOWN DomainException.
const UNKNOWN_KEY_400 = { status: 400, code: 'VALIDATION.FIELD.UNKNOWN' };

const ORIGINAL_ENV = process.env;
const META: ArgumentMetadata = {
  type: 'query',
  metatype: MaterialDownloadQueryDto,
  data: '',
};

beforeEach(() => {
  process.env = { ...ORIGINAL_ENV, NODE_ENV: 'production' };
  process.env.TRUST_PROXY_HOPS = '1';
  process.env.API_PUBLIC_URL = 'https://api.example.test';
  delete process.env.SWAGGER_EXPORT;
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => jest.restoreAllMocks());

afterAll(() => {
  process.env = ORIGINAL_ENV;
});

describe('MaterialDownloadQueryDto under the installed global ValidationPipe', () => {
  it('accepts a request with no query keys', async () => {
    await expect(installedPipe().transform({}, META)).resolves.toBeInstanceOf(
      MaterialDownloadQueryDto,
    );
  });

  it('rejects a caller-supplied storage path with 400 instead of ignoring it', async () => {
    const pipe = installedPipe();
    await expect(
      pipe.transform({ filePath: 'tenant-b/secret.pdf' }, META),
    ).rejects.toMatchObject(UNKNOWN_KEY_400);
  });

  it('rejects any other unknown key with 400', async () => {
    await expect(
      installedPipe().transform({ bucket: 'x' }, META),
    ).rejects.toMatchObject(UNKNOWN_KEY_400);
  });
});
