import { ApiProperty } from '@nestjs/swagger';

/**
 * Response shapes of the tertiary ceremony, certificate and alumni-invitation
 * commands (INV-CONTRACT-023). Each class mirrors the exact object its service
 * returns (the mapper is named on each class); the per-controller
 * `*.response-shape.spec.ts` proves the property sets match.
 */

/** `TertiaryCeremonyService.publish`. */
export class TertiaryCeremonyVersionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) ceremony_key!: string;
  @ApiProperty({ type: 'integer' }) version_no!: number;
  @ApiProperty({ type: String }) audience!: string;
  @ApiProperty({ type: 'integer' }) capacity!: number;
  @ApiProperty({ type: String, format: 'date-time' }) interval_start!: string;
  @ApiProperty({ type: String, format: 'date-time' }) interval_end!: string;
  @ApiProperty({ type: String }) status!: string;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

/** Registration `SELECT` plus replay: both `register` and `cancel` return it. */
export class TertiaryCeremonyRegistrationView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) ceremony_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) award_id!: string;
  @ApiProperty({ type: String }) state!: string;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

/** `view` (tertiary-ceremony-attendance.service.ts). */
export class TertiaryCeremonyAttendanceView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) registration_id!: string;
  @ApiProperty({ type: 'integer' }) version_no!: number;
  @ApiProperty({ type: String }) status!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_id!: string | null;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

/** Certificate `SELECT` plus replay (`TertiaryCertificateService.issue`). */
export class TertiaryCertificateView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) award_id!: string;
  @ApiProperty({ type: 'integer' }) award_version_no!: number;

  @ApiProperty({
    type: String,
    description: 'Exact canonical certificate bytes (JSON text)',
  })
  content_json!: string;

  @ApiProperty({ type: String }) content_sha256!: string;
  @ApiProperty({ type: String }) signature!: string;
  @ApiProperty({ type: String }) issuer_ref!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_id!: string | null;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

/** `TertiaryCertificateRevocationService.revoke`. */
export class TertiaryCertificateRevocationView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: Boolean }) revoked!: boolean;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

/** `invitationView` (tertiary-invitation.service.ts): invite, close, dispatch. */
export class TertiaryAlumniInvitationView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) award_id!: string;
  @ApiProperty({ type: String }) purpose!: string;
  @ApiProperty({ type: String }) channel!: string;
  @ApiProperty({ type: String }) state!: string;
  @ApiProperty({ type: String, format: 'date-time' }) expires_at!: string;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}
