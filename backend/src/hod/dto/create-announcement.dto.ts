import { IsIn, IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

// R27-03: these three fields are written verbatim into announcements
// (hod-grades.service.ts createAnnouncement -> prisma.announcements.create) with
// the global express.json 10MB body limit as the only ceiling, so an unbounded
// title/content could carry an oversized payload into a single DB row. Mirrors the
// round-13 calendar AcademicYearTermDto.name @MaxLength(200) and the
// notification-template body @MaxLength(10000) caps. target_audience must match the
// read-side allowlist (university-dashboard.service.ts filters
// target_audience: { in: ['all', 'staff', 'students'] }) — any other value silently
// produces a permanently non-matching row, so it is allowlisted with @IsIn.
export const HOD_ANNOUNCEMENT_AUDIENCES = ['all', 'staff', 'students'] as const;

export class CreateHodAnnouncementDto {
  @ApiProperty({ description: 'Announcement title', maxLength: 200 })
  @IsString()
  @MaxLength(200)
  title!: string;

  @ApiProperty({ description: 'Announcement content', maxLength: 10000 })
  @IsString()
  @MaxLength(10000)
  content!: string;

  @ApiProperty({
    description: 'Target audience for the announcement',
    enum: HOD_ANNOUNCEMENT_AUDIENCES,
  })
  @IsString()
  @IsIn(HOD_ANNOUNCEMENT_AUDIENCES)
  target_audience!: string;
}
