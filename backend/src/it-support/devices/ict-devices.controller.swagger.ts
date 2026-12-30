import type {
  ApiHeaderOptions,
  ApiOperationOptions,
  ApiResponseNoStatusOptions,
} from '@nestjs/swagger';
import {
  IctCustodyEventPageDto,
  IctDeviceMutationResultDto,
  IctDevicePageDto,
} from './dto/ict-devices.dto';

/** Swagger decorator arguments of IctDevicesController. */
export const CLASS_UNAUTHORIZED: ApiResponseNoStatusOptions = {
  description: 'No session',
};
export const CLASS_FORBIDDEN: ApiResponseNoStatusOptions = {
  description: 'Capability missing for the leaf (no resource detail)',
};
export const CLASS_NOT_FOUND: ApiResponseNoStatusOptions = {
  description:
    'RELEASE.OPERATION.DISABLED, or ICT.RESOURCE.NOT_FOUND (uniform)',
};
export const CLASS_TOO_MANY: ApiResponseNoStatusOptions = {
  description: 'Throttled; no effect',
};
export const LIST_DEVICES_OPERATION: ApiOperationOptions = {
  summary: 'List devices (minimized, keyset-paged)',
  operationId: 'ictDeviceList',
};
export const LIST_DEVICES_OK: ApiResponseNoStatusOptions = {
  type: IctDevicePageDto,
};
export const QUERY_BAD_REQUEST: ApiResponseNoStatusOptions = {
  description: 'Invalid query or cursor',
};
export const REGISTER_DEVICE_OPERATION: ApiOperationOptions = {
  summary: 'Register a device (ZERO_OR_ONE by intent_id)',
  operationId: 'ictDeviceRegister',
};
export const IDEMPOTENCY_KEY_HEADER: ApiHeaderOptions = {
  name: 'Idempotency-Key',
  required: true,
};
export const REGISTER_DEVICE_CREATED: ApiResponseNoStatusOptions = {
  type: IctDeviceMutationResultDto,
};
export const WRITE_BAD_REQUEST: ApiResponseNoStatusOptions = {
  description: 'Validation failed or Idempotency-Key missing',
};
export const REGISTER_DEVICE_CONFLICT: ApiResponseNoStatusOptions = {
  description: 'ICT.ASSET_TAG.CONFLICT or ICT.INTENT.CONFLICT',
};
export const CORRECT_CUSTODY_OPERATION: ApiOperationOptions = {
  summary: 'Correct custody (appends a custody event; compare-and-set)',
  operationId: 'ictDeviceCorrectCustody',
};
export const CORRECT_CUSTODY_OK: ApiResponseNoStatusOptions = {
  type: IctDeviceMutationResultDto,
};
export const CORRECT_CUSTODY_CONFLICT: ApiResponseNoStatusOptions = {
  description:
    'ICT.VERSION.CONFLICT (latest custodian in details) or ICT.INTENT.CONFLICT',
};
export const LIST_CUSTODY_EVENTS_OPERATION: ApiOperationOptions = {
  summary: 'Ordered custody history of one device',
  operationId: 'ictDeviceCustodyEvents',
};
export const LIST_CUSTODY_EVENTS_OK: ApiResponseNoStatusOptions = {
  type: IctCustodyEventPageDto,
};
