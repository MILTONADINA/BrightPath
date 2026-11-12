import { RequestMethod, type Type } from '@nestjs/common';
import {
  METHOD_METADATA,
  PATH_METADATA,
  PIPES_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
import { BrightPathValidationPipe } from './brightpath-validation.pipe';
import { AUTHORITY_FIELD_DENYLIST_VERSION } from './authority-field-denylist';
import { RESPONSE_DTO_KEY } from './response-projection';
import type { ApiDtoErrorsOperationPolicy } from '../graph-api-dto-errors-policy-helper';

/** @nestjs/swagger metadata key written by every ApiResponse decorator. */
const API_RESPONSE_METADATA = 'swagger/apiResponse';

/**
 * Feature 53 FR-001 / FR-004: reads the LIVE Nest route metadata of one
 * controller class and builds the input of the D2 policy verdict. Pure
 * reflection: no I/O, no request, no tenant data.
 */
export interface ApiDtoErrorsInspectedRoute {
  verb: string;
  path: string;
  policy: ApiDtoErrorsOperationPolicy;
  /** FR-006: the route's body is projected onto its response DTO. */
  projectsResponse: boolean;
}

interface RouteArgument {
  index: number;
  pipes?: unknown[];
}

function reflect<T>(key: unknown, target: object): T | undefined {
  return Reflect.getMetadata(key, target) as T | undefined;
}

/** True when a pipe is not the shared BrightPath validation pipe. */
function isForeignPipe(pipe: unknown): boolean {
  return !(
    pipe instanceof BrightPathValidationPipe ||
    pipe === BrightPathValidationPipe
  );
}

function joinPath(controllerPath: unknown, routePath: unknown): string {
  const parts = [controllerPath, routePath].flatMap((part) =>
    (Array.isArray(part) ? part.slice(0, 1) : [part])
      .filter((segment): segment is string => typeof segment === 'string')
      .map((segment) => segment.replace(/^\/+|\/+$/g, ''))
      .filter((segment) => segment.length > 0),
  );
  return `/${parts.join('/')}`;
}

/** The @Body() parameter of a handler, with its declared type. */
function bodyParameter(
  controller: Type<unknown>,
  handlerName: string,
): { typeName: string | undefined; hasLocalPipe: boolean } | undefined {
  const args =
    (Reflect.getMetadata(ROUTE_ARGS_METADATA, controller, handlerName) as
      Record<string, RouteArgument> | undefined) ?? {};
  const prefix = `${RouteParamtypes.BODY}:`;
  const entry = Object.entries(args).find(([key]) => key.startsWith(prefix));
  if (!entry) return undefined;
  const types = Reflect.getMetadata(
    'design:paramtypes',
    controller.prototype as object,
    handlerName,
  ) as Array<{ name?: string }> | undefined;
  return {
    typeName: types?.[entry[1].index]?.name,
    hasLocalPipe: (entry[1].pipes ?? []).some(isForeignPipe),
  };
}

export function inspectControllerRoutes(
  controller: Type<unknown>,
): ApiDtoErrorsInspectedRoute[] {
  const controllerPath = reflect<unknown>(PATH_METADATA, controller);
  if (controllerPath === undefined) return [];
  const prototype = controller.prototype as Record<string, unknown>;
  const classHasSchema =
    reflect<unknown>(API_RESPONSE_METADATA, controller) !== undefined;
  const classProjects = reflect<unknown>(RESPONSE_DTO_KEY, controller);
  const routes: ApiDtoErrorsInspectedRoute[] = [];
  for (const name of Object.getOwnPropertyNames(prototype)) {
    const handler = prototype[name];
    if (typeof handler !== 'function') continue;
    const method = reflect<number>(METHOD_METADATA, handler);
    if (method === undefined) continue;
    const body = bodyParameter(controller, name);
    const scopedPipes = [
      ...(reflect<unknown[]>(PIPES_METADATA, handler) ?? []),
      ...(reflect<unknown[]>(PIPES_METADATA, controller) ?? []),
    ];
    const hasSchema =
      classHasSchema ||
      reflect<unknown>(API_RESPONSE_METADATA, handler) !== undefined;
    routes.push({
      verb: RequestMethod[method] ?? 'UNKNOWN',
      path: joinPath(controllerPath, reflect<unknown>(PATH_METADATA, handler)),
      projectsResponse:
        reflect<unknown>(RESPONSE_DTO_KEY, handler) !== undefined ||
        classProjects !== undefined,
      policy: {
        operationId: `${controller.name}.${name}`,
        takesBody: body !== undefined,
        requestDto: body?.typeName,
        hasResponseSchema: hasSchema,
        // A method, class or body-local pipe replaces the global pipe that applies the
        // authority-field denylist (feature 53 R-3), so such a route does
        // not rely on the current denylist at all.
        authorityDenylistVersion:
          body?.hasLocalPipe || (body && scopedPipes.some(isForeignPipe))
            ? null
            : AUTHORITY_FIELD_DENYLIST_VERSION,
      },
    });
  }
  return routes;
}
