import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateHodAnnouncementDto {
  @ApiProperty({ description: 'Announcement title' })
  @IsString()
  title!: string;

  @ApiProperty({ description: 'Announcement content' })
  @IsString()
  content!: string;

  @ApiProperty({ description: 'Target audience for the announcement' })
  @IsString()
  target_audience!: string;
}
