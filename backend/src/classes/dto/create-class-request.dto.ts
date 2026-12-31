import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { CreateClassDto } from './create-class.dto';

/** POST /classes body: the class plus the replay intent of one filled form. */
export class CreateClassRequestDto extends CreateClassDto {
  @ApiProperty({
    description: 'One per filled form; a retry keeps it',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}

/** The class columns of the body: the intent is not stored on the class. */
export function classFields(body: CreateClassRequestDto): CreateClassDto {
  const fields: CreateClassDto & { intent_id?: string } = { ...body };
  delete fields.intent_id;
  return fields;
}
