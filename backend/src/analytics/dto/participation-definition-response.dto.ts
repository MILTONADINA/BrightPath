import { ApiProperty } from '@nestjs/swagger';

export class ParticipationDefinitionDraftCreatedView {
  @ApiProperty({ format: 'uuid' })
  draftId!: string;
}

export class ParticipationDefinitionPublishedView {
  @ApiProperty({ format: 'uuid' })
  definitionId!: string;

  @ApiProperty({ minimum: 1 })
  versionNo!: number;
}

class ParticipationDefinitionPageMetaView {
  @ApiProperty({ minimum: 1, maximum: 100 })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ type: String, nullable: true })
  nextCursor!: string | null;
}

class ParticipationDefinitionContentView {
  @ApiProperty()
  code!: string;

  @ApiProperty({ type: [String] })
  inputs!: string[];

  @ApiProperty()
  windowDays!: number;

  @ApiProperty()
  formulaRef!: string;

  @ApiProperty()
  permittedUse!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  effectiveFrom!: Date;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  effectiveTo!: Date | null;
}

class ParticipationDefinitionDraftView extends ParticipationDefinitionContentView {
  @ApiProperty({ format: 'uuid' })
  draftId!: string;

  @ApiProperty({ enum: ['DRAFT', 'PUBLISHED'] })
  status!: 'DRAFT' | 'PUBLISHED';

  @ApiProperty({ format: 'uuid' })
  createdBy!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  baseDefinitionId!: string | null;

  @ApiProperty()
  reason!: string;

  @ApiProperty()
  evidenceRef!: string;

  @ApiProperty()
  evidenceProvenance!: string;
}

class ParticipationDefinitionVersionView extends ParticipationDefinitionContentView {
  @ApiProperty({ format: 'uuid' })
  definitionId!: string;

  @ApiProperty({ minimum: 1 })
  version!: number;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  approvedBy!: string | null;
}

export class ParticipationDefinitionDraftPageView {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [ParticipationDefinitionDraftView] })
  data!: ParticipationDefinitionDraftView[];

  @ApiProperty({ type: ParticipationDefinitionPageMetaView })
  meta!: ParticipationDefinitionPageMetaView;
}

export class ParticipationDefinitionVersionPageView {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [ParticipationDefinitionVersionView] })
  data!: ParticipationDefinitionVersionView[];

  @ApiProperty({ type: ParticipationDefinitionPageMetaView })
  meta!: ParticipationDefinitionPageMetaView;
}
