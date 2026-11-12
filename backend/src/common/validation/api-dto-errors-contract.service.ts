import { Injectable, Logger, type Type } from '@nestjs/common';
import { DiscoveryService } from '@nestjs/core';
import { evaluateApiDtoErrorsOperationPolicy } from '../graph-api-dto-errors-policy-helper';
import { AUTHORITY_FIELD_DENYLIST_VERSION } from './authority-field-denylist';
import {
  API_DTO_ERRORS_COLLECTION_MAX,
  API_DTO_ERRORS_DEFAULT_PAGE_SIZE,
} from './api-dto-errors.constants';
import type {
  ApiDtoErrorsContractQueryDto,
  ApiDtoErrorsContractReportDto,
  ApiDtoErrorsContractRowDto,
} from './api-dto-errors-contract.dto';
import { inspectControllerRoutes } from './api-dto-errors-route-inspector';

/**
 * Feature 53 FR-001 / FR-004 / FR-006: applies the D2 policy verdict to every
 * route the running application actually registers. Read-only: it enables or
 * disables nothing, writes nothing and touches no tenant data (route metadata
 * is code, not a tenant record), so no tenant, school, idempotency or audit
 * predicate applies. A route that is not admissible is reported, never
 * silently admitted.
 */
@Injectable()
export class ApiDtoErrorsContractService {
  private readonly logger = new Logger(ApiDtoErrorsContractService.name);

  constructor(private readonly discovery: DiscoveryService) {}

  /** Verdict rows of every registered route, ordered by operation id. */
  inspect(): ApiDtoErrorsContractRowDto[] {
    const controllers = this.discovery
      .getControllers()
      .map((wrapper) => wrapper.metatype)
      .filter((type): type is Type<unknown> => typeof type === 'function');
    const rows = controllers.flatMap((controller) =>
      inspectControllerRoutes(controller).map(
        (route): ApiDtoErrorsContractRowDto => {
          const verdict = evaluateApiDtoErrorsOperationPolicy(route.policy);
          return {
            operation_id: route.policy.operationId,
            http_method: route.verb,
            path: route.path,
            admissible: verdict.admissible,
            violations: verdict.violations,
            projects_response: route.projectsResponse,
          };
        },
      ),
    );
    return rows.sort((a, b) =>
      a.operation_id < b.operation_id
        ? -1
        : a.operation_id > b.operation_id
          ? 1
          : 0,
    );
  }

  report(query: ApiDtoErrorsContractQueryDto): ApiDtoErrorsContractReportDto {
    const all = this.inspect();
    const limit = Math.min(
      query.limit ?? API_DTO_ERRORS_DEFAULT_PAGE_SIZE,
      API_DTO_ERRORS_COLLECTION_MAX,
    );
    const matching = all.filter(
      (row) =>
        (query.after === undefined || row.operation_id > query.after) &&
        (query.violation === undefined ||
          row.violations.includes(query.violation)),
    );
    const items = matching.slice(0, limit);
    const inadmissible = all.filter((row) => !row.admissible).length;
    // Names and counts only: never a request value (SC-006).
    this.logger.log(
      `api_contract_report operations=${all.length} inadmissible=${inadmissible}`,
    );
    return {
      items,
      next_cursor:
        matching.length > limit ? items[items.length - 1].operation_id : null,
      total_operations: all.length,
      inadmissible_operations: inadmissible,
      denylist_version: AUTHORITY_FIELD_DENYLIST_VERSION,
    };
  }
}
