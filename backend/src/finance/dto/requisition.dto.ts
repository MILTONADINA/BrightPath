import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsNumber,
  IsIn,
  Min,
  Max,
  MaxLength,
} from 'class-validator';

const PRIORITIES = ['low', 'normal', 'high', 'urgent'];

export class CreateRequisitionDto {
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

  @ApiProperty({ example: 50000 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(10000000)
  estimated_cost!: number;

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
