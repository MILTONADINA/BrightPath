import { UnprocessableEntityException } from '@nestjs/common';
import {
  assertScaleActivatable,
  GradingScaleError,
  type GradingScaleSpec,
} from './grading-scale-intervals.helper';
import type { ActivateGradingScaleDto } from './dto/grading-scale-version.dto';

/**
 * FR-003 helpers for the grading scale version service: the DTO-to-spec mapping,
 * the activation refusal (422, coded) and a key-sorted canonical form for replay.
 */

export function toSpec(dto: ActivateGradingScaleDto): GradingScaleSpec {
  return {
    input_unit: dto.input_unit,
    resolution_places: dto.resolution_places,
    domain_min: dto.domain_min,
    domain_max: dto.domain_max,
    rounding: dto.rounding
      ? {
          stage: dto.rounding.stage,
          places: dto.rounding.places,
          mode: dto.rounding.mode,
        }
      : null,
    bands: dto.bands.map((band) => ({
      label: band.label,
      lower: band.lower,
      upper: band.upper,
      lower_inclusive: band.lower_inclusive,
      upper_inclusive: band.upper_inclusive,
      points: band.points,
    })),
  };
}

export function requireActivatable(spec: GradingScaleSpec): void {
  try {
    assertScaleActivatable(spec);
  } catch (error) {
    throw toUnprocessable(error);
  }
}

export function toUnprocessable(error: unknown): unknown {
  if (error instanceof GradingScaleError) {
    return new UnprocessableEntityException({
      code: error.code,
      message: error.message,
      first_failing_input: error.firstFailingInput ?? null,
    });
  }
  return error;
}

export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).sort(
      ([a], [b]) => (a < b ? -1 : a > b ? 1 : 0),
    );
    return `{${entries
      .map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`)
      .join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}
