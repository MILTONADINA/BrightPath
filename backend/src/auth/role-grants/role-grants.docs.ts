import { applyDecorators } from '@nestjs/common';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';
import { RoleGrantListResponseDto } from './dto/role-grant-list.dto';
import { RoleGrantCandidatesResponseDto } from './dto/role-grant-candidates.dto';
import { RoleGrantViewDto } from './dto/role-grants.dto';

/** Swagger documentation for RoleGrantsController, kept beside it so the controller stays under its line cap. */
export const ApiRoleGrantListOk = (): MethodDecorator & ClassDecorator =>
  applyDecorators(
    ApiOperation({
      summary: 'List role grants in the caller’s authorized school scope',
    }),
    ApiResponse({ status: 200, type: RoleGrantListResponseDto }),
  );

export const ApiRoleGrantCandidatesOk = (): MethodDecorator & ClassDecorator =>
  applyDecorators(
    ApiOperation({
      summary:
        'List active tenant principals for a grant at an authorized school',
    }),
    ApiResponse({ status: 200, type: RoleGrantCandidatesResponseDto }),
    ApiResponse({
      status: 400,
      description: 'Invalid school, search or pagination',
    }),
    ApiResponse({
      status: 403,
      description: 'Impersonated actor or missing tenant scope',
    }),
  );

export const ApiRoleGrantIssueCreated = (): MethodDecorator & ClassDecorator =>
  applyDecorators(
    ApiOperation({
      summary:
        'BP-GRANT-ISSUE-001: issue one effective-dated role grant at one school',
    }),
    ApiResponse({
      status: 201,
      type: RoleGrantViewDto,
      description: 'The grant (or the first outcome of a retried intent)',
    }),
    ApiResponse({ status: 400, description: 'Invalid body or window' }),
    ApiResponse({
      status: 403,
      description:
        'Self-grant, or the role exceeds the caller delegation authority',
    }),
    ApiResponse({
      status: 404,
      description: 'School not found in the target tenant',
    }),
    ApiResponse({
      status: 409,
      description: 'Duplicate grant, duty conflict or intent reuse',
    }),
  );

export const ApiRoleGrantRevokeCreated = (): MethodDecorator & ClassDecorator =>
  applyDecorators(
    ApiOperation({
      summary:
        'BP-GRANT-REVOKE-001: revoke one role grant (a new fact; history kept)',
    }),
    ApiResponse({
      status: 201,
      type: RoleGrantViewDto,
      description:
        'The revoked grant (or the first outcome of a retried intent)',
    }),
    ApiResponse({
      status: 403,
      description: 'The grant exceeds the caller authority',
    }),
    ApiResponse({ status: 404, description: 'Not found in the caller scope' }),
    ApiResponse({
      status: 409,
      description:
        'Already revoked, last school administrator, or intent reuse',
    }),
  );

export const ApiPlatformGrantIssueCreated = (): MethodDecorator &
  ClassDecorator =>
  applyDecorators(
    ApiOperation({
      summary:
        'BP-GRANT-ISSUE-001 (PLATFORM): a live platform operator grants platform_operator to another existing profile',
    }),
    ApiResponse({
      status: 201,
      type: RoleGrantViewDto,
      description: 'The grant (or the first outcome of a retried intent)',
    }),
    ApiResponse({
      status: 403,
      description:
        'Self-grant, impersonation, no AAL2 session, or the caller is not a live platform operator',
    }),
    ApiResponse({
      status: 404,
      description: 'No active profile for that principal',
    }),
    ApiResponse({
      status: 409,
      description:
        'The principal is already a live platform operator, or intent reuse',
    }),
  );

export const ApiPlatformGrantRevokeCreated = (): MethodDecorator &
  ClassDecorator =>
  applyDecorators(
    ApiOperation({
      summary:
        'BP-GRANT-REVOKE-001: revoke one PLATFORM (platform operator) grant (a new fact; history kept)',
    }),
    ApiResponse({
      status: 201,
      type: RoleGrantViewDto,
      description:
        'The revoked grant (or the first outcome of a retried intent)',
    }),
    ApiResponse({
      status: 404,
      description: 'Not found, or the caller is not a live platform operator',
    }),
    ApiResponse({
      status: 409,
      description:
        'Already revoked, last live platform operator, or intent reuse',
    }),
  );
