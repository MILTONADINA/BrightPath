import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsDateString,
  IsIn,
  IsNotEmpty,
  MaxLength,
} from 'class-validator';

export class CreateMealPlanDto {
  @ApiProperty({ description: 'Meal date', example: '2026-06-12' })
  @IsDateString()
  date!: string;

  @ApiProperty({
    description: 'Meal type',
    enum: ['breakfast', 'lunch', 'dinner', 'snack'],
    example: 'lunch',
  })
  @IsIn(['breakfast', 'lunch', 'dinner', 'snack'])
  meal_type!: 'breakfast' | 'lunch' | 'dinner' | 'snack';

  @ApiProperty({ description: 'Main course', maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  main_course!: string;

  @ApiPropertyOptional({ description: 'Side dishes', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  sides?: string;

  @ApiPropertyOptional({ description: 'Dessert', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  dessert?: string;
}
