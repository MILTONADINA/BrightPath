import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Response contract of POST /backup/restore (feature 81 FR-001, FR-003,
 * US-81.1). Response-only: the request stays RestoreBackupDto.
 */

export class BackupRestoreNotUndoneItemDto {
  @ApiProperty({
    enum: [
      'PROVIDER_EFFECTS',
      'DELIVERED_MESSAGES',
      'AUDIT_AND_IDEMPOTENCY_RECORDS',
      'TABLES_OUTSIDE_RESTORE_ALLOWLIST',
    ],
  })
  effectClass!: string;

  @ApiProperty()
  description!: string;

  @ApiPropertyOptional({
    type: [String],
    description:
      'Table names, only for TABLES_OUTSIDE_RESTORE_ALLOWLIST; never row data',
  })
  tables?: string[];

  @ApiProperty({
    enum: [
      'RECONCILE_BY_ORIGINAL_IDENTITY',
      'MANUAL_REVIEW',
      'NONE_RETAINED_BY_DESIGN',
    ],
  })
  remedy!: string;
}

export class BackupRestoreEffectBucketDto {
  @ApiProperty({ minimum: 0 })
  count!: number;

  @ApiProperty({
    type: [String],
    description:
      'Original idempotency identities of the effects in this bucket',
  })
  keys!: string[];
}

export class BackupRestoreReconciliationDto {
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description:
      'Snapshot instant (the backup exportedAt); null when unparseable',
  })
  snapshotAt!: string | null;

  @ApiProperty({
    description:
      'False when the effect ledger was unreadable, truncated, older than its retention, or the provider lookup failed',
  })
  complete!: boolean;

  @ApiProperty({
    type: [String],
    enum: [
      'invalid_snapshot_instant',
      'ledger_unavailable',
      'ledger_truncated',
      'snapshot_before_ledger_retention',
      'provider_lookup_failed',
    ],
  })
  incompleteReasons!: string[];

  @ApiProperty({
    minimum: 0,
    description: 'Keyed effects committed after the snapshot instant',
  })
  committedAfterSnapshot!: number;

  @ApiProperty({
    minimum: 0,
    description: 'Of those, declared internal-only and rewound by the restore',
  })
  internalOnly!: number;

  @ApiProperty({
    type: BackupRestoreEffectBucketDto,
    description: 'Matched at the provider by the original identity',
  })
  reconciled!: BackupRestoreEffectBucketDto;

  @ApiProperty({
    type: BackupRestoreEffectBucketDto,
    description:
      'Provider outcome unknown; awaiting the provider or manual repair, never re-sent',
  })
  indeterminate!: BackupRestoreEffectBucketDto;

  @ApiProperty({
    enum: [0],
    description: 'Always 0: reconciliation never re-issues an effect',
  })
  reissued!: 0;
}

export class BackupRestoreResultDto {
  @ApiProperty()
  success!: boolean;

  @ApiProperty({ type: [String] })
  restoredTables!: string[];

  @ApiProperty({ type: [String] })
  clearedTables!: string[];

  @ApiProperty({ minimum: 0 })
  totalRecords!: number;

  @ApiProperty({ type: [BackupRestoreNotUndoneItemDto] })
  notUndone!: BackupRestoreNotUndoneItemDto[];

  @ApiProperty({ type: BackupRestoreReconciliationDto })
  reconciliation!: BackupRestoreReconciliationDto;
}
