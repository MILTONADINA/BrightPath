import { Controller, Get, Res, Req } from '@nestjs/common';
import { Public } from '../public.decorator';
import { Response, Request } from 'express';
import * as crypto from 'crypto';

const CSRF_COOKIE_NAME = 'brightpath_csrf';
const CSRF_TOKEN_LENGTH = 32; // 32 bytes = 64 hex chars

@Controller('auth')
export class CsrfController {
  @Public()
  @Get('csrf-token')
  getToken(@Req() req: Request, @Res() res: Response): void {
    const token = crypto.randomBytes(CSRF_TOKEN_LENGTH).toString('hex');

    res.cookie(CSRF_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/api/v1',
      maxAge: 3600000, // 1 hour
    });

    res.json({ token });
  }
}
