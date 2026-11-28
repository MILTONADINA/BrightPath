import { applyDecorators } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import {
  CountryProfileContactValidationDto,
  CountryProfileLabelSetDto,
  CountryProfileNameValidationDto,
  CountryProfilePageDto,
  CountryProfileSelectionDto,
  CountryProfileSelectionResponseDto,
  CountryProfileVersionDto,
} from './dto/country-profiles.dto';

const ORG_HEADER = {
  name: 'x-organization-id',
  required: false,
  description: 'Leaf school; required when the caller holds more than one.',
};
const RELEASE_UNAVAILABLE =
  'RELEASE.AUTHORITY.UNAVAILABLE (active release profile missing/unverifiable or control plane unavailable)';
const IDEMPOTENCY_HEADER = {
  name: 'Idempotency-Key',
  required: true,
  description: 'Shared IdempotencyInterceptor key.',
};

/**
 * Swagger-only decorators of `CountryProfilesController`, composed per route.
 * `applyDecorators` applies its list first to last, while stacked decorators
 * apply bottom-up, so each list is the former stack reversed: the Swagger
 * metadata (and so the OpenAPI document) is built in the same order. Routes,
 * guards, `@SkipRoles`, `@HttpCode` and throttles stay on the controller.
 */
export const CountryProfilesControllerDocs = () =>
  applyDecorators(
    ApiTooManyRequestsResponse({ description: 'Rate limited' }),
    ApiForbiddenResponse({
      description: 'Missing capability (COUNTRY_PROFILE.CAPABILITY.REQUIRED)',
    }),
    ApiUnauthorizedResponse({ description: 'Unauthenticated' }),
    ApiBearerAuth('supabase-jwt'),
    ApiTags('Settings: Country Profiles'),
  );

export const ApiListOk = () =>
  applyDecorators(
    ApiOkResponse({ type: CountryProfilePageDto }),
    ApiOperation({
      summary:
        'List country profile versions (EVIDENCED only unless platform operator)',
    }),
  );

export const ApiGetVersionOk = () =>
  applyDecorators(
    ApiNotFoundResponse({ description: 'COUNTRY_PROFILE.VERSION.NOT_FOUND' }),
    ApiOkResponse({ type: CountryProfileVersionDto }),
    ApiOperation({ summary: 'Read one country profile version' }),
  );

export const ApiGetSelectionOk = () =>
  applyDecorators(
    ApiNotFoundResponse({ description: 'COUNTRY_PROFILE.SCOPE.NOT_FOUND' }),
    ApiOkResponse({ type: CountryProfileSelectionResponseDto }),
    ApiHeader(ORG_HEADER),
    ApiOperation({
      summary: "Read the caller school's selected country profile",
    }),
  );

export const ApiSelectOk = () =>
  applyDecorators(
    ApiUnprocessableEntityResponse({
      description: 'COUNTRY_PROFILE.VERSION.NOT_EVIDENCED',
    }),
    ApiConflictResponse({
      description:
        'COUNTRY_PROFILE.SELECTION.STALE_BASE / COUNTRY_PROFILE.INTENT.CONFLICT / IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    }),
    ApiServiceUnavailableResponse({ description: RELEASE_UNAVAILABLE }),
    ApiNotFoundResponse({
      description:
        'COUNTRY_PROFILE.VERSION.NOT_FOUND or foreign scope / RELEASE.OPERATION.DISABLED',
    }),
    ApiOkResponse({ type: CountryProfileSelectionDto }),
    ApiHeader(IDEMPOTENCY_HEADER),
    ApiHeader(ORG_HEADER),
    ApiOperation({
      summary: 'Select the exact country profile version for the caller school',
    }),
  );

export const ApiValidateContactOk = () =>
  applyDecorators(
    ApiUnprocessableEntityResponse({
      description:
        'COUNTRY_PROFILE.VERSION.NOT_EVIDENCED / COUNTRY_PROFILE.RULESET.INVALID',
    }),
    ApiNotFoundResponse({ description: 'COUNTRY_PROFILE.SELECTION.NOT_FOUND' }),
    ApiOkResponse({ type: CountryProfileContactValidationDto }),
    ApiHeader(ORG_HEADER),
    ApiOperation({
      summary:
        "Validate a phone or address against the selected profile's rule set",
    }),
  );

export const ApiValidateNameOk = () =>
  applyDecorators(
    ApiOkResponse({ type: CountryProfileNameValidationDto }),
    ApiOperation({
      summary:
        'Validate a full name without splitting, folding or normalizing it',
    }),
  );

export const ApiUpdateLabelsOk = () =>
  applyDecorators(
    ApiUnprocessableEntityResponse({ description: 'LOCALE.LABEL_SET.INVALID' }),
    ApiConflictResponse({
      description:
        'LOCALE.LABEL_SET.STALE_BASE / COUNTRY_PROFILE.INTENT.CONFLICT',
    }),
    ApiOkResponse({ type: CountryProfileLabelSetDto }),
    ApiHeader(IDEMPOTENCY_HEADER),
    ApiHeader(ORG_HEADER),
    ApiOperation({
      summary: 'Configure a purpose-bound label set for the caller school',
    }),
  );

export const ApiUpsertOk = () =>
  applyDecorators(
    ApiUnprocessableEntityResponse({
      description: 'COUNTRY_PROFILE.VERSION.INVALID (includes ENABLED status)',
    }),
    ApiConflictResponse({
      description:
        'COUNTRY_PROFILE.VERSION.IMMUTABLE / COUNTRY_PROFILE.INTENT.CONFLICT',
    }),
    ApiServiceUnavailableResponse({ description: RELEASE_UNAVAILABLE }),
    ApiNotFoundResponse({ description: 'RELEASE.OPERATION.DISABLED' }),
    ApiOkResponse({ type: CountryProfileVersionDto }),
    ApiHeader(IDEMPOTENCY_HEADER),
    ApiOperation({
      summary:
        'Propose, publish or retire a catalogue version (platform operator only)',
    }),
  );
