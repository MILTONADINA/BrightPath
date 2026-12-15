import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  RELEASE_ACTIVATION_STATES,
  type ReleaseActivationState,
} from '../release-activation/release-activation-states';

/**
 * ADR-007 control-plane success bodies (feature 53 FR-006 projection
 * allow-lists). Every ReleaseAuthorityControlController route binds one of these
 * classes with `@ProjectResponseOnto`, so a 2xx body can carry only the members
 * its operation really returns and a column added to a Prisma row cannot ride
 * along.
 *
 * They describe the SUCCESS outcomes of ReleaseAuthorityControlService,
 * ReleaseAuthorityAdmissionStore and ReleaseAuthorityStore only: `REFUSED` and
 * `UNAVAILABLE` are thrown as typed HTTP refusals by `controlEffect`, so they
 * never reach a body. A member is optional because the typed outcomes share the
 * `outcome` discriminator, not because a field may silently be missing — each
 * outcome fills exactly the members its `@ApiPropertyOptional` description
 * names.
 *
 * No class-validator decorator appears here on purpose. These classes describe
 * outbound data only; nothing on them is ever accepted from a caller, and the
 * feature-53 DTO invariants (FR-003 bounds, FR-004 authority fields) govern
 * request validation, where a caller-supplied value could become authority.
 */

/** Documented fence generation; Postgres bigint values are small counters. */
const GENERATION = {
  type: Number,
  description:
    'Durable monotonic fence generation of the target after the effect; it advances by exactly one per committed write.',
} as const;

/** `POST release-authority/manifests/admit-artifact` and `admit-profile`. */
export class ControlAdmissionResponseDto {
  @ApiProperty({
    enum: ['ADMITTED', 'REPLAYED', 'INDETERMINATE'],
    description:
      'ADMITTED: the verified manifest was written; REPLAYED: this intent already produced that effect; INDETERMINATE: a commit may have happened and could not be proven, so resolve it by intent.',
  })
  outcome!: 'ADMITTED' | 'REPLAYED' | 'INDETERMINATE';

  @ApiPropertyOptional({
    description: 'ADMITTED and REPLAYED: digest of the admitted manifest.',
  })
  manifest_digest?: string;

  @ApiPropertyOptional({
    description:
      'ADMITTED: digest of the verified receipt stored with the manifest.',
  })
  receipt_digest?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'REPLAYED: effect id of the original admission audit row.',
  })
  effect_id?: string;

  @ApiPropertyOptional({
    description:
      'INDETERMINATE: the intent to resolve through GET intents/:intentId.',
  })
  intent_id?: string;

  @ApiPropertyOptional({
    description:
      'INDETERMINATE from the durable effect store: digest of the exact document whose commit could not be proven. Not produced by this operation today; declared so the allow-list already covers the typed uncertain outcome.',
  })
  evidence_digest?: string;
}

/** `POST release-authority/manifests/transitions` and `manifests/recover`. */
export class ControlTransitionResponseDto {
  @ApiProperty({
    enum: ['COMMITTED', 'REPLAYED', 'INDETERMINATE'],
    description:
      'COMMITTED: the edge was applied; REPLAYED: this intent already committed it; INDETERMINATE: a commit may have happened and could not be proven, so resolve it by intent.',
  })
  outcome!: 'COMMITTED' | 'REPLAYED' | 'INDETERMINATE';

  @ApiPropertyOptional({
    enum: [...RELEASE_ACTIVATION_STATES],
    description:
      'COMMITTED and REPLAYED: the activation state the edge reached.',
  })
  state?: ReleaseActivationState;

  @ApiPropertyOptional(GENERATION)
  generation?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'COMMITTED and REPLAYED: effect id of the audit row.',
  })
  effect_id?: string;

  @ApiPropertyOptional({
    description:
      'INDETERMINATE: the intent to resolve through GET intents/:intentId.',
  })
  intent_id?: string;

  @ApiPropertyOptional({
    description:
      'INDETERMINATE from the durable effect store: digest of the exact document whose commit could not be proven. Not produced by this operation today; declared so the allow-list already covers the typed uncertain outcome.',
  })
  evidence_digest?: string;
}

/** `GET release-authority/intents/:intentId` (D-CP-6 receipt lookup). */
export class ControlIntentResponseDto {
  @ApiProperty({
    enum: ['REPLAYED'],
    description:
      'The intent resolved to the effect it originally committed; an inaccessible or unknown intent is a 404/403 refusal, never an empty body.',
  })
  outcome!: 'REPLAYED';

  @ApiProperty({
    format: 'uuid',
    description: 'Effect id written by the intent, for reconciliation.',
  })
  effect_id!: string;

  @ApiProperty(GENERATION)
  generation!: number;

  @ApiProperty({
    enum: [...RELEASE_ACTIVATION_STATES, 'ADMITTED', 'COHORT_CHANGED'],
    description:
      'Audit to_state of the intent: an activation state, or ADMITTED for an admission intent.',
  })
  state!: string;
}
