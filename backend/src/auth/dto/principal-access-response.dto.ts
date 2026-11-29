import { ApiProperty } from '@nestjs/swagger';

/**
 * Response shapes of the access-administration and access-grant routes
 * (INV-CONTRACT-023). Rows returned as Prisma reads them carry every column
 * of their model; mapped results mirror the named helper. The per-controller
 * `*.response-shape.spec.ts` proves the property sets match.
 */

const DENY_REASONS = [
  'NO_IDENTITY',
  'METADATA_MISSING',
  'METADATA_INCOMPLETE',
  'PATH_NOT_DECLARED',
  'SCOPE_MISSING',
  'NO_GRANT',
  'GRANT_READ_INCOMPLETE',
  'PURPOSE_REQUIRED',
  'PURPOSE_FORBIDDEN',
  'MFA_REQUIRED',
  'RELATIONSHIP_REQUIRED',
  'DUTY_CONFLICT',
];

/** `AuthorityDecision` (evaluatePrincipalAuthority): an allowing grant or a reason. */
export class PrincipalPermissionCheckView {
  @ApiProperty({ type: Boolean }) allowed!: boolean;
  @ApiProperty({ type: String }) operationId!: string;
  @ApiProperty({
    type: String,
    format: 'uuid',
    required: false,
    description: 'Allowed only: the grant that allows the operation',
  })
  grantId?: string;
  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    required: false,
    description: 'Allowed only',
  })
  organizationId?: string | null;
  @ApiProperty({
    type: String,
    format: 'date-time',
    required: false,
    description: 'Allowed only',
  })
  effectiveFrom?: string;
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    required: false,
    description: 'Allowed only',
  })
  effectiveTo?: string | null;
  @ApiProperty({
    type: String,
    enum: DENY_REASONS,
    required: false,
    description: 'Denied only: the reason code (never a rank)',
  })
  reason?: string;
}

/** `PrincipalAccessAdminService.composerOptions`. */
export class PrincipalComposerOptionsView {
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, enum: ['SCHOOL'] }) scope_kind!: 'SCHOOL';
  @ApiProperty({ type: [String] }) operations!: string[];
  @ApiProperty({ type: String }) authority_stamp!: string;
}

/** One component of a composed custom role (`composeCustomRole`). */
export class PrincipalCustomRoleComponentView {
  @ApiProperty({ type: [String] }) operations!: string[];
  @ApiProperty({ type: [String] }) purposes!: string[];
  @ApiProperty({ type: [String] }) forbidden_purposes!: string[];
}

/** The `access_custom_roles` row (`PrincipalAccessAdminService.compose`). */
export class PrincipalCustomRoleView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String }) name!: string;
  @ApiProperty({ type: [PrincipalCustomRoleComponentView] })
  components!: PrincipalCustomRoleComponentView[];
  @ApiProperty({ type: [String] }) operations!: string[];
  @ApiProperty({ type: [String] }) forbidden_purposes!: string[];
  @ApiProperty({ type: String, format: 'uuid' }) created_by!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) request_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** The `access_exit_fences` row. */
export class PrincipalExitFenceRowView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) principal_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) effective_at!: string;
  @ApiProperty({ type: String }) status!: string;
  @ApiProperty({ type: String, format: 'uuid' }) created_by!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) request_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: string;
}

/** `PrincipalAccessAdminService.scheduleExit`: the fence plus its processing result. */
export class PrincipalExitScheduleView {
  @ApiProperty({ type: PrincipalExitFenceRowView })
  fence!: PrincipalExitFenceRowView;
  @ApiProperty({
    type: Boolean,
    description: 'Whether the boundary is reached',
  })
  due!: boolean;
  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'string' },
    description: 'Work-item state by kind; empty until the fence is due',
  })
  items!: Record<string, string>;
}

/** The `access_grants` row (GrantRecord as Prisma returns it). */
export class PrincipalGrantRowView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  tenant_id!: string | null;
  @ApiProperty({ type: String }) scope_kind!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  organization_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid' }) principal_id!: string;
  @ApiProperty({ type: [String] }) operations!: string[];
  @ApiProperty({ type: [String] }) purposes!: string[];
  @ApiProperty({ type: [String] }) forbidden_purposes!: string[];
  @ApiProperty({ type: Boolean }) delegable!: boolean;
  @ApiProperty({ type: String }) mfa_condition!: string;
  @ApiProperty({ type: String, format: 'date-time' }) effective_from!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  effective_to!: string | null;
  @ApiProperty({ type: String }) status!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  parent_grant_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid' }) granted_by!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) request_digest!: string;
  @ApiProperty({ type: String }) grant_key!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: string;
  @ApiProperty({ type: String, nullable: true }) role!: string | null;
}

/** `PrincipalAccessAdminService.list`. */
export class PrincipalGrantPageView {
  @ApiProperty({ type: [PrincipalGrantRowView] })
  items!: PrincipalGrantRowView[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}

/** `GrantDeliveryView` (principal-grant-delivery.helper.ts). */
export class PrincipalGrantDeliveryView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) grant_id!: string;
  @ApiProperty({ type: String }) channel!: string;
  @ApiProperty({ type: String, enum: ['PENDING', 'SENT', 'FAILED'] })
  state!: string;
  @ApiProperty({ type: String, nullable: true }) failure_code!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  attempted_at!: string | null;
}

/** `IssuedGrant` (PrincipalCapabilitiesService.issue); no delivery on a replay. */
export class PrincipalIssuedGrantView {
  @ApiProperty({ type: PrincipalGrantRowView }) grant!: PrincipalGrantRowView;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
  @ApiProperty({ type: PrincipalGrantDeliveryView, nullable: true })
  delivery!: PrincipalGrantDeliveryView | null;
}

/** `PrincipalAccessAdminService.deliveries` (facts, never acceptance). */
export class PrincipalGrantDeliveriesView {
  @ApiProperty({ type: String }) grant_status!: string;
  @ApiProperty({ type: [PrincipalGrantDeliveryView] })
  deliveries!: PrincipalGrantDeliveryView[];
}

/** `DelegableOperation` (principal-capabilities.helper.ts). */
export class PrincipalDelegableOperationView {
  @ApiProperty({ type: String }) operationId!: string;
  @ApiProperty({ type: String, enum: ['SCHOOL', 'TENANT'] }) scopeKind!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  organizationId!: string | null;
  @ApiProperty({ type: [String] }) forbiddenPurposes!: string[];
  @ApiProperty({ type: [String] }) purposes!: string[];
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  effectiveTo!: string | null;
  @ApiProperty({ type: String }) mfaCondition!: string;
  @ApiProperty({ type: String, format: 'uuid' }) grantId!: string;
}

/** `DelegableSet` (`deriveDelegableSet`). */
export class PrincipalDelegableSetView {
  @ApiProperty({ type: Boolean }) canIssue!: boolean;
  @ApiProperty({ type: String, enum: ['SCHOOL', 'TENANT'] }) scopeKind!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  organizationId!: string | null;
  @ApiProperty({ type: [PrincipalDelegableOperationView] })
  operations!: PrincipalDelegableOperationView[];
  @ApiProperty({
    type: String,
    description: 'Stale-grantor stamp to send back when issuing',
  })
  authorityStamp!: string;
}
