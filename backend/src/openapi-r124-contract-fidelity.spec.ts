import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

type Schema = {
  type?: string;
  format?: string;
  nullable?: boolean;
  properties?: Record<string, Schema>;
  required?: string[];
};

type Operation = {
  security?: Array<Record<string, unknown>>;
  parameters?: Array<{ name?: string; in?: string }>;
};

type OpenApiDocument = {
  paths: Record<string, Record<string, Operation>>;
  components?: { schemas?: Record<string, Schema> };
};

const document = JSON.parse(
  readFileSync(resolve(process.cwd(), 'openapi.json'), 'utf8'),
) as OpenApiDocument;

const schemas = document.components?.schemas ?? {};
const schema = (name: string): Schema => {
  expect(schemas[name]).toBeDefined();
  return schemas[name];
};

const propertyNames = (name: string): string[] =>
  Object.keys(schema(name).properties ?? {}).sort();

const requiredNames = (name: string): string[] =>
  [...(schema(name).required ?? [])].sort();

const operation = (path: string, method: string): Operation => {
  expect(document.paths[path]?.[method]).toBeDefined();
  return document.paths[path][method];
};

describe('R124 OpenAPI contract fidelity', () => {
  it('publishes every production client route and its bearer boundary', () => {
    operation('/api/v1/health/students/{studentId}/profile', 'get');

    for (const [path, method] of [
      ['/api/v1/queues/jobs/{jobId}/result', 'get'],
      ['/api/v1/health/rls-check', 'get'],
      ['/api/v1/health/data-integrity', 'get'],
      ['/api/v1/health/performance', 'get'],
      ['/api/v1/health/security', 'get'],
      ['/api/v1/health/integrations', 'get'],
      ['/api/v1/health/database/connectivity', 'get'],
      ['/api/v1/health/database', 'get'],
      ['/api/v1/queues/status', 'get'],
    ] as const) {
      expect(operation(path, method).security).toContainEqual({
        'supabase-jwt': [],
      });
    }

    expect(operation('/api/v1/health', 'get').security).toBeUndefined();
    expect(
      operation('/api/v1/health/detailed', 'get').security,
    ).toBeUndefined();
  });

  it('publishes validated request bodies instead of empty objects', () => {
    expect(propertyNames('InitiateMpesaPaymentDto')).toEqual([
      'amount',
      'invoice_id',
      'phone_number',
    ]);
    expect(requiredNames('InitiateMpesaPaymentDto')).toEqual([
      'amount',
      'invoice_id',
      'phone_number',
    ]);

    expect(propertyNames('CreateFeeStructureDto')).toEqual(
      expect.arrayContaining([
        'academic_year_id',
        'amount',
        'category',
        'name',
      ]),
    );
    expect(requiredNames('CreateFeeStructureDto')).toEqual(
      expect.arrayContaining([
        'academic_year_id',
        'amount',
        'category',
        'name',
      ]),
    );
    expect(schema('CreateFeeStructureDto').properties?.amount?.type).toBe(
      'string',
    );
    expect(propertyNames('UpdateFeeStructureDto')).toContain('amount');

    expect(propertyNames('CreateInvoiceDto')).toEqual(
      expect.arrayContaining([
        'amount',
        'client_request_id',
        'due_date',
        'student_id',
      ]),
    );
    expect(requiredNames('CreateInvoiceDto')).toEqual(['amount', 'student_id']);
    expect(propertyNames('UpdateInvoiceDto')).toEqual(
      expect.arrayContaining(['amount_paid', 'notes', 'status']),
    );

    expect(schema('BulkRiskScoreDto').properties?.studentIds).toMatchObject({
      type: 'array',
    });
    expect(propertyNames('UpdateOptInDto')).toEqual(['channelType', 'optedIn']);
    expect(propertyNames('CreateOfflinePackDto')).toEqual(
      expect.arrayContaining(['manifest', 'name', 'size_bytes']),
    );
    expect(propertyNames('ReportTemplateBodyDto')).toEqual(
      expect.arrayContaining(['name', 'query_config', 'report_type']),
    );
    expect(propertyNames('ResolveAlertDto')).toEqual(['resolution']);
    expect(propertyNames('DismissAlertDto')).toEqual(['reason']);
    // O-05-2 (DECIDED, features 05/78/82): /auth/impersonation/* is absent
    // from the release-1 build, not merely denied, so neither its routes nor
    // its request body are published (the DTO stays validated in source;
    // see api-dto-errors-fr-003.spec.ts).
    expect(
      Object.keys(document.paths).filter((path) =>
        path.includes('/auth/impersonation'),
      ),
    ).toEqual([]);
    expect(schemas.EndImpersonationDto).toBeUndefined();
    expect(propertyNames('WithdrawCourseEnrollmentDto')).toEqual(['reason']);
    expect(propertyNames('PwaInstallDto')).toEqual([
      'device_info',
      'install_source',
    ]);
    // Feature 69: POST /lms/offline/packs/{id}/download now publishes the
    // admission-bound body (leaf school, device, logical-effect key) instead
    // of the retired device_info-only RecordDownloadDto.
    expect(propertyNames('LmsOfflinePackDownloadDto')).toEqual([
      'data_cost_warning_acknowledged',
      'device_id',
      'device_info',
      'intent_id',
      'organization_id',
    ]);
    expect(requiredNames('LmsOfflinePackDownloadDto')).toEqual([
      'device_id',
      'intent_id',
      'organization_id',
    ]);
  });

  it('publishes requiredness and nullable scalar types exactly', () => {
    expect(propertyNames('VersionCheckResponseDto')).toEqual([
      'currentVersion',
      'isForceUpdate',
      'minimumVersion',
      'updateUrl',
    ]);
    expect(requiredNames('ReviewUpgradeRequestDto')).toContain('action');
    expect(requiredNames('SaveTaxConfigDto')).not.toContain('taxNumber');
    expect(requiredNames('CreateStudentWithProfileDto')).not.toContain(
      'p_medical_info',
    );

    for (const [name, property] of [
      ['MessageResponseDto', 'attachmentUrl'],
      ['MessageResponseDto', 'clientMessageId'],
      ['MessageResponseDto', 'replyToId'],
      ['ConversationResponseDto', 'title'],
      ['ConversationResponseDto', 'lastMessageAt'],
      ['PaginatedMessagesResponseDto', 'nextCursor'],
    ] as const) {
      expect(schema(name).properties?.[property]).toMatchObject({
        type: 'string',
        nullable: true,
      });
    }
  });

  it('publishes every keyed query parameter consumed by the handlers', () => {
    for (const [path, method, names] of [
      ['/api/v1/conversations/{id}/messages', 'get', ['before', 'limit']],
      ['/api/v1/exams/student/{studentId}/seating', 'get', ['exam_session_id']],
      ['/api/v1/plan-templates', 'get', ['limit']],
      [
        '/api/v1/communication/workflows/{workflowId}/executions',
        'get',
        ['limit'],
      ],
      ['/api/v1/platform/audit-logs', 'get', ['limit']],
      ['/api/v1/platform/system/activity', 'get', ['limit']],
    ] as const) {
      const published = (operation(path, method).parameters ?? [])
        .filter((parameter) => parameter.in === 'query')
        .map((parameter) => parameter.name);
      expect(published).toEqual(expect.arrayContaining([...names]));
    }
  });
});
