import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import {
  CommKeysetPageDto,
  CommKeysetQueryDto,
} from '../audiences/comm-keyset.helper';

export class RecipientLearnerCandidateQueryDto extends CommKeysetQueryDto {
  @ApiPropertyOptional({
    description: 'Part of a first or last name, or of an admission number',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}

export class RecipientGuardianCandidateQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  learner_ref!: string;
}

export class RecipientLearnerCandidateDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() admission_number!: string;
}

export class RecipientLearnerCandidatePageDto extends CommKeysetPageDto {
  @ApiProperty({ type: [RecipientLearnerCandidateDto] })
  items!: RecipientLearnerCandidateDto[];
}

export class RecipientGuardianCandidateDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
}

export class RecipientGuardianCandidateListDto {
  @ApiProperty({ type: [RecipientGuardianCandidateDto] })
  items!: RecipientGuardianCandidateDto[];
}
