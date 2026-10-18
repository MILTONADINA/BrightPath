import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsIn,
  MaxLength,
  IsUUID,
} from 'class-validator';
import { IsExactMoney } from '../../common/exact-money.decorator';

const PRIORITIES = ['low', 'normal', 'high', 'urgent'];

export class CreateRequisitionDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Stable client-generated identity for this logical request',
  })
  @IsUUID()
  client_request_id!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Required when the authorizing role spans several schools',
  })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  title!: string;

  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  category!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiProperty({ type: String, example: '50000.00' })
  @IsExactMoney({ min: '0', max: '10000000' })
  estimated_cost!: string;

  @ApiProperty({ enum: PRIORITIES })
  @IsIn(PRIORITIES)
  priority!: string;
}

export class UpdateRequisitionDto {
  @ApiProperty({
    enum: ['approved', 'rejected', 'processing', 'completed', 'pending'],
  })
  @IsIn(['approved', 'rejected', 'processing', 'completed', 'pending'])
  status!: string;
}
