import { applyDecorators, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import {
  AlumniOecFlagGate,
  AlumniOecReleaseGuard,
} from './alumni-oec-release.guard';

type ThrottleLimits = Parameters<typeof Throttle>[0];

/**
 * POST /alumni/events/:id/check-ins, /attendance-decisions and
 * /versions/:v/publish were each bound twice (feature 46 event model and
 * feature 48 event operations); Express served only the feature 48 handler.
 * Feature 46 owns the event resource, so its handlers survive and also carry
 * every route-level refusal the removed feature 48 handler enforced: the
 * staff role gate (ADMIN, PRINCIPAL), the `alumni.eventops.enabled` release
 * flag (RELEASE.OPERATION.DISABLED) and its rate limits, merged with the
 * survivor's own.
 */
export const AlumniEventOpsRefusals = (limits: ThrottleLimits) =>
  applyDecorators(
    UseGuards(RolesGuard, AlumniOecReleaseGuard),
    Roles(UserRole.ADMIN, UserRole.PRINCIPAL),
    AlumniOecFlagGate('alumni.eventops.enabled'),
    Throttle(limits),
  );
