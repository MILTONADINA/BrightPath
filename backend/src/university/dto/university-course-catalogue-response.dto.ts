import { ApiProperty } from '@nestjs/swagger';

export class CourseCatalogueDraftView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) course_id!: string;
  @ApiProperty({ format: 'uuid' }) department_id!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ enum: ['draft', 'published'] }) state!: string;
  @ApiProperty() revision!: number;
  @ApiProperty() code!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ type: String, nullable: true }) description!: string | null;
  @ApiProperty() credits!: number;
  @ApiProperty() lecture_hours!: number;
  @ApiProperty() lab_hours!: number;
  @ApiProperty() tutorial_hours!: number;
  @ApiProperty({ description: 'The caller wrote or edited this draft' })
  written_by_me!: boolean;
  @ApiProperty({ description: 'The caller began this open first version' })
  can_discard!: boolean;
}

export class CourseCatalogueCourseView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) department_id!: string;
  @ApiProperty() code!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ type: String, nullable: true }) description!: string | null;
  @ApiProperty() credits!: number;
  @ApiProperty() lecture_hours!: number;
  @ApiProperty() lab_hours!: number;
  @ApiProperty() tutorial_hours!: number;
  @ApiProperty({ enum: ['published', 'retired'] }) state!: string;
  @ApiProperty() version!: number;
}

export class CourseCatalogueCountsView {
  @ApiProperty() published!: number;
  @ApiProperty() drafts!: number;
  @ApiProperty() retired!: number;
}

export class CourseCatalogueCoursePage {
  @ApiProperty({ type: [CourseCatalogueCourseView], maxItems: 100 })
  items!: CourseCatalogueCourseView[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ type: CourseCatalogueCountsView })
  counts!: CourseCatalogueCountsView;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: string;
}

export class CourseCatalogueDraftPage {
  @ApiProperty({ type: [CourseCatalogueDraftView], maxItems: 100 })
  items!: CourseCatalogueDraftView[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: string;
}

export class CourseCatalogueDepartmentView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() code!: string;
  @ApiProperty() name!: string;
}

export class CourseCatalogueDepartmentPage {
  @ApiProperty({ type: [CourseCatalogueDepartmentView], maxItems: 100 })
  items!: CourseCatalogueDepartmentView[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: string;
}

export class CourseCatalogueRetiredView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: ['retired'] }) state!: string;
}

export class CourseCatalogueDiscardedView {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: ['discarded'] }) state!: string;
}
