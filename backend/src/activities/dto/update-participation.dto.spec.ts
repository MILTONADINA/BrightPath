import { ArgumentMetadata, ValidationPipe } from '@nestjs/common';
import { UpdateParticipationDto } from './activities.dto';

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});
const meta: ArgumentMetadata = {
  type: 'body',
  metatype: UpdateParticipationDto,
};

describe('UpdateParticipationDto', () => {
  it.each(['active', 'inactive'])('accepts status %s', async (status) => {
    await expect(pipe.transform({ status }, meta)).resolves.toMatchObject({
      status,
    });
  });

  it.each(['completed', 'ACTIVE', 'banana', ''])(
    'rejects the unknown status %p with a 400',
    async (status) => {
      await expect(pipe.transform({ status }, meta)).rejects.toMatchObject({
        status: 400,
      });
    },
  );
});
