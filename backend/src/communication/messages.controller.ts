import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
} from '@nestjs/common';
import { CreateMessageDto } from './dto/create-message.dto';
import { MessagesService } from './messages.service';
import { SupabaseGuard } from '../auth/supabase.guard';

interface AuthenticatedRequest {
  user: {
    sub: string;
  };
}

@Controller('communication/messages')
@UseGuards(SupabaseGuard)
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Post()
  create(@Body() data: CreateMessageDto, @Request() req: AuthenticatedRequest) {
    // SupabaseGuard populates req.user.sub with the authenticated user's ID
    const userId = req.user.sub;
    return this.messagesService.create(data, userId);
  }

  @Get()
  findAll(@Request() req: AuthenticatedRequest) {
    // Return messages for the authenticated user
    return this.messagesService.findAll(req.user.sub);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.messagesService.findOne(id);
  }
}
