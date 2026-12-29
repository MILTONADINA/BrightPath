#!/usr/bin/env node

import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const gradeRoute = '/api/v1/grades/bulk-upsert';
const eventRoute = '/api/v1/events';
const attendanceRoute = '/api/v1/attendance/configured-sessions/{id}/commits';
// Committed-effect identity read: reconciles an indeterminate attendance commit.
const commitReadRoute = '/api/v1/attendance/configured-sessions/{id}/commit';
// ADR-012 7.1 native session lifecycle. Bind and logout carry the native
// Bearer; revoke is authenticated ONLY by its capability and must publish no
// security requirement (no Bearer, no cookie).
const nativeSessionRoutes = {
  bind: {
    route: '/api/v1/auth/native/session/bind',
    operationId: 'NativeSessionController_bind',
    request: 'NativeBindDto',
    required: [],
    response: 'NativeBindResponseDto',
    bearer: true,
  },
  logout: {
    route: '/api/v1/auth/native/session/logout',
    operationId: 'NativeSessionController_logout',
    request: 'NativeLogoutDto',
    required: ['sessionId'],
    response: 'NativeRevocationResponseDto',
    bearer: true,
  },
  revoke: {
    route: '/api/v1/auth/native/session/revoke',
    operationId: 'NativeSessionController_revoke',
    request: 'NativeRevocationDto',
    required: ['sessionId', 'capability'],
    response: 'NativeRevocationResponseDto',
    bearer: false,
  },
};
// Feature 09 phone notification inbox. List and unread count are enveloped;
// the read receipt carries its own `success`, so it is published bare.
const notificationRoutes = {
  list: {
    route: '/api/v1/notifications',
    method: 'get',
    operationId: 'NotificationController_getNotifications',
    response: 'NotificationInboxPageDto',
    status: '200',
    enveloped: true,
  },
  unreadCount: {
    route: '/api/v1/notifications/unread-count',
    method: 'get',
    operationId: 'NotificationController_getUnreadCount',
    response: 'NotificationUnreadCountDto',
    status: '200',
    enveloped: true,
  },
  markRead: {
    route: '/api/v1/notifications/{id}/read',
    method: 'post',
    operationId: 'NotificationController_markAsRead',
    response: 'NotificationReadReceiptDto',
    status: '200',
    enveloped: false,
  },
};
// Component schemas the mobile client needs without an operation referencing
// them. Each entry must exist in the canonical spec (checked below).
const MOBILE_SCHEMA_ROOTS = { AppRole: 'AppRole' };

function operationAt(source, route, method, operationId) {
  const operation = source.paths?.[route]?.[method];
  if (!operation) throw new Error(`Canonical OpenAPI spec has no ${method.toUpperCase()} ${route}`);
  if (operation.operationId !== operationId) {
    throw new Error(
      `${method.toUpperCase()} ${route} operationId changed: ${String(operation.operationId)}`,
    );
  }
  return operation;
}

function assertBearer(source, operation, label) {
  const names = new Set(
    (operation.security ?? source.security ?? []).flatMap((entry) =>
      Object.keys(entry),
    ),
  );
  if (!names.has('supabase-jwt')) {
    throw new Error(`${label} is no longer protected by supabase-jwt`);
  }
  return names;
}

function validateGradeOperation(source) {
  const operation = operationAt(
    source,
    gradeRoute,
    'post',
    'GradesController_bulkUpsert',
  );
  const schema = operation.requestBody?.content?.['application/json']?.schema;
  if (schema?.type !== 'array' || typeof schema.items?.$ref !== 'string') {
    throw new Error(`POST ${gradeRoute} must accept an array of schema references`);
  }
  if (schema.maxItems !== 100) {
    throw new Error(`POST ${gradeRoute} must publish maxItems=100; got ${String(schema.maxItems)}`);
  }
  assertBearer(source, operation, `POST ${gradeRoute}`);
  return operation;
}

function validateEventOperation(source) {
  const operation = operationAt(
    source,
    eventRoute,
    'get',
    'EventsController_list',
  );
  const parameters = new Map(
    (operation.parameters ?? []).map((parameter) => [parameter.name, parameter]),
  );
  const after = parameters.get('after')?.schema;
  const limit = parameters.get('limit')?.schema;
  if (after?.maxLength !== 512 || limit?.minimum !== 1 ||
      limit?.maximum !== 100 || limit?.default !== 25) {
    throw new Error(`GET ${eventRoute} cursor/page bounds changed`);
  }
  const response = operation.responses?.['200']?.content?.['application/json']?.schema;
  if (response?.properties?.data?.$ref !== '#/components/schemas/EventFeedResponseDto') {
    throw new Error(`GET ${eventRoute} must return the EventFeedResponseDto envelope`);
  }
  assertBearer(source, operation, `GET ${eventRoute}`);
  return operation;
}

function validateCommitReadOperation(source) {
  const operation = operationAt(
    source,
    commitReadRoute,
    'get',
    'AttendanceCommitReadController_committed',
  );
  const response = operation.responses?.['200']?.content?.['application/json']?.schema;
  if (response?.properties?.data?.$ref !== '#/components/schemas/CommittedSessionViewDto') {
    throw new Error(`GET ${commitReadRoute} must return the CommittedSessionViewDto envelope`);
  }
  assertBearer(source, operation, `GET ${commitReadRoute}`);
  return operation;
}

function validateNativeSessionOperation(source, spec) {
  const label = `POST ${spec.route}`;
  const operation = operationAt(source, spec.route, 'post', spec.operationId);
  const request = operation.requestBody?.content?.['application/json']?.schema;
  if (operation.requestBody?.required !== true ||
      request?.$ref !== `#/components/schemas/${spec.request}`) {
    throw new Error(`${label} must require the ${spec.request} body`);
  }
  const published = source.components?.schemas?.[spec.request]?.required ?? [];
  if (spec.required.some((field) => !published.includes(field))) {
    throw new Error(`${label} ${spec.request} must require ${spec.required.join(', ')}`);
  }
  const response = operation.responses?.['200']?.content?.['application/json']?.schema;
  if (response?.properties?.data?.$ref !== `#/components/schemas/${spec.response}`) {
    throw new Error(`${label} must return the ${spec.response} envelope`);
  }
  if (spec.bearer) {
    assertBearer(source, operation, label);
  } else if ((operation.security ?? source.security ?? []).length !== 0) {
    throw new Error(`${label} is capability-only and must publish no security requirement`);
  }
  return operation;
}

function validateNotificationOperation(source, spec) {
  const label = `${spec.method.toUpperCase()} ${spec.route}`;
  const operation = operationAt(source, spec.route, spec.method, spec.operationId);
  const schema = operation.responses?.[spec.status]?.content?.['application/json']?.schema;
  const ref = spec.enveloped ? schema?.properties?.data?.$ref : schema?.$ref;
  if (ref !== `#/components/schemas/${spec.response}`) {
    throw new Error(`${label} must return ${spec.response}`);
  }
  const limit = (operation.parameters ?? []).find(
    (parameter) => parameter.name === 'limit',
  );
  if (limit && limit.schema?.maximum !== 100) {
    throw new Error(`${label} page bound changed`);
  }
  assertBearer(source, operation, label);
  return operation;
}

function schemaNameFromRef(ref) {
  const prefix = '#/components/schemas/';
  if (!ref.startsWith(prefix)) {
    throw new Error(`Mobile contract contains unsupported external ref: ${ref}`);
  }
  return decodeURIComponent(ref.slice(prefix.length));
}

// OpenAPI Generator 7.20.0 dart-dio quotes every enum value whose schema type
// is `number` (AbstractDartCodegen.toEnumValue only leaves `int` unquoted), so
// built_value emits `wireName: r'1'` and a numeric enum goes on the wire as the
// STRING "1". Its built_value enum template already emits `wireNumber:` for
// `integer` enums. A `number` enum whose every value is a safe integer admits
// exactly the same JSON values as the `integer` enum with that list, so it is
// published to the generator as `integer`. Any other numeric enum (a fraction,
// null or an empty list) cannot be serialised as a number and fails closed.
export function normalizeNumericEnums(value, path) {
  if (Array.isArray(value)) {
    value.forEach((item, index) => normalizeNumericEnums(item, `${path}[${index}]`));
    return value;
  }
  if (!value || typeof value !== 'object') return value;
  if (value.type === 'number' && Array.isArray(value.enum)) {
    if (value.enum.length === 0 || !value.enum.every(Number.isSafeInteger)) {
      throw new Error(
        `${path} is a numeric enum the mobile generator cannot serialise as a number: ` +
          JSON.stringify(value.enum),
      );
    }
    value.type = 'integer';
  }
  for (const [key, child] of Object.entries(value)) {
    normalizeNumericEnums(child, `${path}.${key}`);
  }
  return value;
}

export function extractMobileOpenApi(source) {
  const grade = validateGradeOperation(source);
  const events = validateEventOperation(source);
  const attendance = operationAt(
    source, attendanceRoute, 'post', 'AttendanceConfiguredCommitController_commit',
  );
  assertBearer(source, attendance, `POST ${attendanceRoute}`);
  const commitRead = validateCommitReadOperation(source);
  const native = Object.fromEntries(
    Object.entries(nativeSessionRoutes).map(([name, spec]) => [
      name,
      validateNativeSessionOperation(source, spec),
    ]),
  );
  const inbox = Object.fromEntries(
    Object.entries(notificationRoutes).map(([name, spec]) => [
      name,
      validateNotificationOperation(source, spec),
    ]),
  );
  const operations = [
    grade,
    events,
    attendance,
    commitRead,
    ...Object.values(native),
    ...Object.values(inbox),
  ];
  // Operations are published verbatim, so an inline numeric enum there would
  // reach the generator un-normalised; refuse it instead.
  JSON.stringify(operations, (key, value) => {
    if (value?.type === 'number' && Array.isArray(value.enum)) {
      throw new Error(`Mobile operation declares an inline numeric enum: ${JSON.stringify(value.enum)}`);
    }
    return value;
  });
  const schemaNames = new Set();
  const pending = [];

  function enqueueRefs(value) {
    if (Array.isArray(value)) {
      value.forEach(enqueueRefs);
      return;
    }
    if (!value || typeof value !== 'object') return;
    if (typeof value.$ref === 'string') pending.push(value.$ref);
    Object.values(value).forEach(enqueueRefs);
  }
  operations.forEach(enqueueRefs);
  // Schema-only root: the canonical role vocabulary, so Flutter consumes the
  // generated AppRole enum instead of copying APP_ROLES. It adds no operation.
  pending.push(`#/components/schemas/${MOBILE_SCHEMA_ROOTS.AppRole}`);
  while (pending.length > 0) {
    const name = schemaNameFromRef(pending.shift());
    if (schemaNames.has(name)) continue;
    const schema = source.components?.schemas?.[name];
    if (!schema) throw new Error(`Canonical OpenAPI spec has no schema ${name}`);
    schemaNames.add(name);
    enqueueRefs(schema);
  }

  const securityNames = new Set();
  operations.forEach((operation) => {
    for (const entry of operation.security ?? source.security ?? []) {
      Object.keys(entry).forEach((name) => securityNames.add(name));
    }
  });
  const securitySchemes = Object.fromEntries(
    [...securityNames].sort().map((name) => {
      const scheme = source.components?.securitySchemes?.[name];
      if (!scheme) throw new Error(`Canonical OpenAPI spec has no security scheme ${name}`);
      return [name, scheme];
    }),
  );
  const schemas = Object.fromEntries(
    [...schemaNames].sort().map((name) => [
      name,
      normalizeNumericEnums(structuredClone(source.components.schemas[name]), name),
    ]),
  );
  const tagNames = new Set(operations.flatMap((operation) => operation.tags ?? []));
  const tags = (source.tags ?? []).filter((tag) => tagNames.has(tag.name));
  const clientRoute = (route) => route.replace(/^\/api\/v1/, '');

  return {
    openapi: source.openapi,
    info: source.info,
    ...(source.servers ? { servers: source.servers } : {}),
    paths: {
      [clientRoute(gradeRoute)]: { post: grade },
      [clientRoute(eventRoute)]: { get: events },
      [clientRoute(attendanceRoute)]: { post: attendance },
      [clientRoute(commitReadRoute)]: { get: commitRead },
      ...Object.fromEntries(
        Object.entries(nativeSessionRoutes).map(([name, spec]) => [
          clientRoute(spec.route),
          { post: native[name] },
        ]),
      ),
      ...Object.fromEntries(
        Object.entries(notificationRoutes).map(([name, spec]) => [
          clientRoute(spec.route),
          { [spec.method]: inbox[name] },
        ]),
      ),
    },
    components: { schemas, securitySchemes },
    ...(tags.length > 0 ? { tags } : {}),
  };
}

function main() {
  const [inputPath, outputPath] = process.argv.slice(2);
  if (!inputPath || !outputPath) {
    console.error('usage: node extract-mobile-openapi.mjs <backend-openapi.json> <output.json>');
    process.exit(2);
  }
  const source = JSON.parse(readFileSync(inputPath, 'utf8'));
  writeFileSync(
    outputPath,
    `${JSON.stringify(extractMobileOpenApi(source), null, 2)}\n`,
  );
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
