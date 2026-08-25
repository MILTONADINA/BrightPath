import { Global, Module } from '@nestjs/common';
import { EventsGateway } from './events.controller';
import { EventsService } from './events.service';
import { PrismaModule } from '../prisma/prisma.module';

@Global()
@Module({
  imports: [PrismaModule],
  controllers: [EventsGateway],
  providers: [EventsService],
  exports: [EventsService],
})
export class EventsModule {}
