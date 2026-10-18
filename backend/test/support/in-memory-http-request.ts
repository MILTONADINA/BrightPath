import { INestApplication } from '@nestjs/common';
import { IncomingMessage, ServerResponse } from 'http';
import { Socket } from 'net';
import { Duplex } from 'stream';

export interface InjectedHttpResponse {
  status: number;
  body: unknown;
}

/**
 * Drive the real Nest/Express router without opening a socket. Managed test
 * sandboxes may reject listen(2), while this still exercises route matching,
 * guards, parameter binding, and global pipes end to end.
 */
export async function injectGet(
  app: INestApplication,
  path: string,
): Promise<InjectedHttpResponse> {
  const socket = new Duplex({
    read() {},
    write(_chunk, _encoding, callback) {
      callback();
    },
  });
  // IncomingMessage/ServerResponse require net.Socket in their public types,
  // but only consume the Duplex surface exercised by this in-memory adapter.
  const httpSocket = socket as unknown as Socket;
  const request = new IncomingMessage(httpSocket);
  request.method = 'GET';
  request.url = path;
  request.headers = { host: 'localhost' };

  const response = new ServerResponse(request);
  response.assignSocket(httpSocket);
  let responseBody = '';
  const end = response.end.bind(response);
  response.end = ((chunk?: unknown, encoding?: BufferEncoding) => {
    if (Buffer.isBuffer(chunk)) responseBody += chunk.toString();
    else if (typeof chunk === 'string')
      responseBody += Buffer.from(chunk, encoding).toString();
    else if (chunk instanceof Uint8Array)
      responseBody += Buffer.from(chunk).toString();
    return encoding ? end(chunk as never, encoding) : end(chunk as never);
  }) as typeof response.end;

  const finished = new Promise<void>((resolve, reject) => {
    response.once('finish', resolve);
    response.once('error', reject);
    socket.once('error', reject);
  });

  const handler = app.getHttpAdapter().getInstance() as unknown as (
    request: IncomingMessage,
    response: ServerResponse,
  ) => void;
  handler(request, response);
  await finished;

  return {
    status: response.statusCode,
    body: responseBody ? JSON.parse(responseBody) : undefined,
  };
}
