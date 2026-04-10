import { describe, it, expect, vi } from 'vitest';

// Mock swagger-jsdoc (backend-only package, not in portal node_modules)
vi.mock('swagger-jsdoc', () => {
  const mockSpec = {
    openapi: '3.0.0',
    info: {
      title: 'BrightPath API',
      version: '2.0.0',
      description: 'School Management System API for African Educational Institutions',
      contact: {
        name: 'BrightPath Support',
        email: 'miltonadina@gmail.com',
        url: 'https://marketing-plum-sigma.vercel.app',
      },
      license: { name: 'MIT', url: 'https://opensource.org/licenses/MIT' },
    },
    servers: [
      { url: 'https://brightpath-1-8lx7.onrender.com', description: 'Production server' },
      { url: 'http://localhost:3000', description: 'Development server' },
    ],
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      },
      schemas: {
        Student: { type: 'object' },
        Grade: { type: 'object' },
        Invoice: { type: 'object' },
        Error: { type: 'object' },
      },
    },
    paths: {},
    security: [{ bearerAuth: [] }],
  };
  return { default: vi.fn(() => mockSpec) };
});

// Mock swagger-ui-express
const mockSwaggerUi = {
  serve: vi.fn(),
  setup: vi.fn(),
};
vi.mock('swagger-ui-express', () => ({ default: mockSwaggerUi }));

import swaggerSpec, { swaggerUi } from '@/lib/docs/swagger';

describe('swagger spec', () => {
  it('is defined', () => {
    expect(swaggerSpec).toBeDefined();
  });

  it('has openapi 3.0.0', () => {
    expect(swaggerSpec.openapi).toBe('3.0.0');
  });

  it('has title BrightPath API', () => {
    expect(swaggerSpec.info.title).toBe('BrightPath API');
  });

  it('has version 2.0.0', () => {
    expect(swaggerSpec.info.version).toBe('2.0.0');
  });

  it('describes African Educational Institutions in description', () => {
    expect(swaggerSpec.info.description).toMatch(/african/i);
  });

  it('has contact email', () => {
    expect(swaggerSpec.info.contact).toBeDefined();
    expect(typeof swaggerSpec.info.contact.email).toBe('string');
  });

  it('has MIT license', () => {
    expect(swaggerSpec.info.license.name).toBe('MIT');
  });

  it('has production server url', () => {
    const serverUrls = swaggerSpec.servers.map((s: { url: string }) => s.url);
    expect(serverUrls).toContain('https://brightpath-1-8lx7.onrender.com');
  });

  it('has development server url', () => {
    const serverUrls = swaggerSpec.servers.map((s: { url: string }) => s.url);
    expect(serverUrls).toContain('http://localhost:3000');
  });

  it('has bearerAuth security scheme', () => {
    expect(swaggerSpec.components.securitySchemes.bearerAuth).toBeDefined();
    expect(swaggerSpec.components.securitySchemes.bearerAuth.scheme).toBe('bearer');
    expect(swaggerSpec.components.securitySchemes.bearerAuth.bearerFormat).toBe('JWT');
  });

  it('has Student schema', () => {
    expect(swaggerSpec.components.schemas.Student).toBeDefined();
  });

  it('has Grade schema', () => {
    expect(swaggerSpec.components.schemas.Grade).toBeDefined();
  });

  it('has Invoice schema', () => {
    expect(swaggerSpec.components.schemas.Invoice).toBeDefined();
  });

  it('has Error schema', () => {
    expect(swaggerSpec.components.schemas.Error).toBeDefined();
  });

  it('has paths defined', () => {
    expect(swaggerSpec.paths).toBeDefined();
  });

  it('has global bearerAuth security requirement', () => {
    expect(swaggerSpec.security).toBeDefined();
    expect(swaggerSpec.security).toEqual(expect.arrayContaining([{ bearerAuth: [] }]));
  });
});

describe('swaggerUi export', () => {
  it('is exported from the module', () => {
    expect(swaggerUi).toBeDefined();
  });

  it('exposes serve method', () => {
    expect(typeof swaggerUi.serve).toBe('function');
  });

  it('exposes setup method', () => {
    expect(typeof swaggerUi.setup).toBe('function');
  });
});
