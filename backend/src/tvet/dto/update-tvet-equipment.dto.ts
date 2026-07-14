import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';

/**
 * Body for PATCH /tvet/equipment/:equipmentId. The portal only ever sends the
 * operational status (updateEquipmentStatus), so status is the sole field. The
 * tvet_equipment.status column is unbounded text; 50 mirrors the create DTO.
 */
export class UpdateTvetEquipmentDto {
  @ApiProperty({ description: 'Operational status of the equipment' })
  @IsString()
  @MaxLength(50)
  status!: string;
}
