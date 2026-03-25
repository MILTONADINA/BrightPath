import { Module } from '@nestjs/common';
import { RealTimeMessagesController } from './messages.controller';
import { MessagesService } from './messages.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [RealTimeMessagesController],
  providers: [MessagesService],
  exports: [MessagesService],
})
export class RealTimeMessagesModule {}
