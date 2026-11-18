import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
} from '@nestjs/common';

/** Minimal test-only filter that renders HttpException bodies verbatim. */
@Catch(HttpException)
export class DomainExceptionFilterForTests implements ExceptionFilter {
  catch(exception: HttpException, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<{
      status: (n: number) => { json: (b: unknown) => void };
    }>();
    res.status(exception.getStatus()).json(exception.getResponse());
  }
}
