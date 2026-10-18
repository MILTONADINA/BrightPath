import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

export enum ApprovalListStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
}

export enum CommunicationDeliveryChannel {
  EMAIL = 'email',
  SMS = 'sms',
  WHATSAPP = 'whatsapp',
}

export class CommunicationListQueryDto extends PaginationQueryDto {}

export class DeliveryRecipientListQueryDto {
  @ApiPropertyOptional({ enum: CommunicationDeliveryChannel })
  @IsOptional()
  @IsEnum(CommunicationDeliveryChannel)
  channel?: CommunicationDeliveryChannel;
}

export class ApprovalListQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    enum: ApprovalListStatus,
    default: ApprovalListStatus.PENDING,
  })
  @IsOptional()
  @IsEnum(ApprovalListStatus)
  status?: ApprovalListStatus;
}
