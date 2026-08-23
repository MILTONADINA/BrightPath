import { Controller, Get, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiProperty,
  DocumentBuilder,
  SwaggerModule,
} from '@nestjs/swagger';
import { configureApp } from './app-setup';
import {
  applyGlobalResponseEnvelope,
  createBrightPathOpenApiDocument,
} from './openapi-response-envelope';

class CountPayload {
  @ApiProperty()
  count!: number;
}

@Controller('envelope-probe')
class EnvelopeProbeController {
  @Get('raw')
  @ApiOkResponse({ type: CountPayload })
  @ApiBadRequestResponse({
    schema: { type: 'object', properties: { error: { type: 'string' } } },
  })
  raw(): CountPayload {
    return { count: 5 };
  }

  @Get('explicit')
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['success', 'data'],
      properties: {
        success: { type: 'boolean' },
        data: { type: 'string' },
      },
    },
  })
  explicit(): { success: true; data: string } {
    return { success: true, data: 'already wrapped' };
  }

  @Get('download')
  @ApiOkResponse({
    content: { 'text/csv': { schema: { type: 'string', format: 'binary' } } },
  })
  download(): string {
    return 'a,b';
  }
}

describe('BrightPath OpenAPI response envelope', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [EnvelopeProbeController],
    }).compile();
    app = moduleRef.createNestApplication();
  });

  afterAll(async () => app.close());

  it('documents the actual {success,data} wire shape for every raw JSON success', () => {
    const document = createBrightPathOpenApiDocument(
      app,
      new DocumentBuilder().setTitle('contract').setVersion('1').build(),
    );
    const responses = document.paths['/envelope-probe/raw'].get?.responses;
    const success = responses?.['200'];
    expect(success).toBeDefined();
    if (!success || '$ref' in success) throw new Error('missing 200 response');
    const schema = success.content?.['application/json']?.schema;

    expect(schema).toEqual(
      expect.objectContaining({
        type: 'object',
        required: ['success', 'data'],
        properties: expect.objectContaining({
          success: { type: 'boolean', enum: [true] },
          data: { $ref: '#/components/schemas/CountPayload' },
          meta: {
            $ref: '#/components/schemas/BrightPathResponseMeta',
          },
        }),
      }),
    );
    expect(document.components?.schemas?.BrightPathResponseMeta).toBeDefined();
  });

  it('preserves explicit envelopes, errors, and non-JSON success bodies', () => {
    const document = createBrightPathOpenApiDocument(
      app,
      new DocumentBuilder().setTitle('contract').setVersion('1').build(),
    );
    const explicit =
      document.paths['/envelope-probe/explicit'].get?.responses?.['200'];
    const badRequest =
      document.paths['/envelope-probe/raw'].get?.responses?.['400'];
    const download =
      document.paths['/envelope-probe/download'].get?.responses?.['200'];
    if (!explicit || '$ref' in explicit) throw new Error('missing explicit');
    if (!badRequest || '$ref' in badRequest) throw new Error('missing 400');
    if (!download || '$ref' in download) throw new Error('missing download');

    expect(explicit.content?.['application/json']?.schema).toEqual(
      expect.objectContaining({ required: ['success', 'data'] }),
    );
    expect(explicit.content?.['application/json']?.schema).not.toHaveProperty(
      'x-brightpath-response-envelope',
    );
    expect(badRequest.content?.['application/json']?.schema).toEqual({
      type: 'object',
      properties: { error: { type: 'string' } },
    });
    expect(download.content?.['text/csv']?.schema).toEqual({
      type: 'string',
      format: 'binary',
    });
  });

  it('is idempotent and never nests a second envelope', () => {
    const document = createBrightPathOpenApiDocument(
      app,
      new DocumentBuilder().setTitle('contract').setVersion('1').build(),
    );
    const once = JSON.stringify(document);
    applyGlobalResponseEnvelope(document);
    expect(JSON.stringify(document)).toBe(once);
  });

  it('wires the transformed document into runtime Swagger setup and export', async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [EnvelopeProbeController],
    }).compile();
    const wiredApp = moduleRef.createNestApplication();
    const setup = jest
      .spyOn(SwaggerModule, 'setup')
      .mockImplementation(() => undefined);

    try {
      configureApp(wiredApp);
      const document = setup.mock.calls[0]?.[2];
      expect(document).toBeDefined();
      const response =
        document?.paths['/api/v1/envelope-probe/raw'].get?.responses?.['200'];
      if (!response || '$ref' in response) throw new Error('missing 200');
      expect(response.content?.['application/json']?.schema).toHaveProperty(
        'x-brightpath-response-envelope',
        true,
      );
    } finally {
      setup.mockRestore();
      await wiredApp.close();
    }
  });
});
