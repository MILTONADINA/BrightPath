import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { PolicyDecisionDto } from './governed-policies/governed-policy.dto';

export class AlumniFeedbackGrantChoiceDto extends PolicyDecisionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid', description: 'The caller’s registration' })
  @IsUUID()
  participant_id!: string;

  @ApiProperty({ description: 'Who may read the response' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  audience!: string;

  @ApiProperty({ description: 'true grants, false withdraws' })
  @IsBoolean()
  granted!: boolean;
}

export class AlumniFeedbackGrantQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  participant_id!: string;
}

export class AlumniFeedbackGrantViewDto {
  @ApiProperty() grantId!: string;
  @ApiProperty() receiptId!: string;
  @ApiProperty() version!: number;
  @ApiProperty() audience!: string;
}
