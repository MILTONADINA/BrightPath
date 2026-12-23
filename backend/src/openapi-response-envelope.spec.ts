import { Controller, Get, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiProperty,
  DocumentBuilder,
  type OpenAPIObject,
  SwaggerModule,
} from '@nestjs/swagger';
import { configureApp } from './app-setup';
import {
  applyGlobalResponseEnvelope,
  createBrightPathOpenApiDocument,
} from './openapi-response-envelope';

// Explicit synthetic deployment settings: none is compiled in (INV-TRUTH-247).
process.env.TRUST_PROXY_HOPS = '1';
process.env.API_PUBLIC_URL = 'https://api.example.test';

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

  it('resolves explicit success shapes through refs and composed schemas', () => {
    const explicit = {
      type: 'object' as const,
      properties: { success: { type: 'boolean' as const } },
    };
    const document = {
      openapi: '3.0.0',
      info: { title: 'composed', version: '1' },
      paths: {
        '/refs': {
          get: {
            responses: {
              200: {
                description: 'refs',
                content: {
                  'application/json': {
                    schema: { $ref: '#/components/schemas/Explicit' },
                  },
                },
              },
              201: {
                description: 'allOf',
                content: {
                  'application/json': {
                    schema: {
                      allOf: [{ $ref: '#/components/schemas/Explicit' }],
                    },
                  },
                },
              },
              202: {
                description: 'oneOf',
                content: {
                  'application/json': {
                    schema: { oneOf: [explicit, explicit] },
                  },
                },
              },
              203: {
                description: 'anyOf',
                content: {
                  'application/json': {
                    schema: { anyOf: [explicit, explicit] },
                  },
                },
              },
              204: {
                description: 'escaped ref',
                content: {
                  'application/json': {
                    schema: { $ref: '#/components/schemas/Slash~1Name~0Tag' },
                  },
                },
              },
            },
          },
        },
      },
      components: {
        schemas: {
          Explicit: explicit,
          'Slash/Name~Tag': explicit,
        },
      },
    } as OpenAPIObject;

    applyGlobalResponseEnvelope(document);

    const responses = document.paths['/refs'].get?.responses ?? {};
    for (const status of ['200', '201', '202', '203', '204']) {
      const response = responses[status];
      if (!response || '$ref' in response) throw new Error(`missing ${status}`);
      expect(response.content?.['application/json']?.schema).not.toHaveProperty(
        'x-brightpath-response-envelope',
      );
    }
    expect(
      document.components?.schemas?.BrightPathResponseMeta,
    ).toBeUndefined();
  });

  it('wraps unresolved and cyclic schemas while skipping non-body cases', () => {
    const existingMeta = { type: 'object' as const, description: 'existing' };
    const document = {
      openapi: '3.0.0',
      info: { title: 'edge cases', version: '1' },
      paths: {
        '/missing': {
          get: {
            responses: {
              '2XX': {
                description: 'unresolved',
                content: {
                  'application/vnd.brightpath+json; charset=utf-8': {
                    schema: { $ref: '#/components/schemas/Missing' },
                  },
                },
              },
              200: { $ref: '#/components/responses/Shared' },
              201: { description: 'no content' },
              205: {
                description: 'external schema ref',
                content: {
                  'application/json': {
                    schema: {
                      $ref: 'https://schemas.example.test/result.json',
                    },
                  },
                },
              },
              300: {
                description: 'not success',
                content: {
                  'application/json': { schema: { type: 'string' } },
                },
              },
            },
          },
        },
        '/cycle': {
          patch: {
            responses: {
              200: {
                description: 'cycle',
                content: {
                  'text/json': {
                    schema: { $ref: '#/components/schemas/CycleA' },
                  },
                },
              },
            },
          },
        },
        '/empty': {},
        '/absent': null,
      },
      components: {
        schemas: {
          CycleA: { $ref: '#/components/schemas/CycleB' },
          CycleB: { $ref: '#/components/schemas/CycleA' },
          BrightPathResponseMeta: existingMeta,
        },
      },
    } as unknown as OpenAPIObject;

    applyGlobalResponseEnvelope(document);

    const unresolved = document.paths['/missing'].get?.responses?.['2XX'];
    const external = document.paths['/missing'].get?.responses?.['205'];
    const cycle = document.paths['/cycle'].patch?.responses?.['200'];
    if (!unresolved || '$ref' in unresolved) throw new Error('missing 2XX');
    if (!external || '$ref' in external) throw new Error('missing 205');
    if (!cycle || '$ref' in cycle) throw new Error('missing cycle');
    expect(
      unresolved.content?.['application/vnd.brightpath+json; charset=utf-8']
        ?.schema,
    ).toHaveProperty('x-brightpath-response-envelope', true);
    expect(cycle.content?.['text/json']?.schema).toHaveProperty(
      'x-brightpath-response-envelope',
      true,
    );
    expect(external.content?.['application/json']?.schema).toHaveProperty(
      'x-brightpath-response-envelope',
      true,
    );
    expect(document.components?.schemas?.BrightPathResponseMeta).toBe(
      existingMeta,
    );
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
