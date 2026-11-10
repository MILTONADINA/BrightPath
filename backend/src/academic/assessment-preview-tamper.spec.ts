import { ValidationPipe } from '@nestjs/common';
import { PreviewAssessmentDto } from './dto/academic-structure.dto';

/**
 * FR-001 (BP-ASSESSMENT-POLICY-001, BP-BLUEPRINT-0176-R02-AC-001): a client-calculated
 * total must never override the NestJS recomputation. The preview body is validated by
 * the same ValidationPipe options the application installs (app-setup.ts: whitelist,
 * forbidNonWhitelisted, transform), so a body that carries a client total is refused at
 * the route boundary, and a body of exact source values is accepted.
 */
const globalPipeOptions = {
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
} as const;

const previewBodyPipe = new ValidationPipe(globalPipeOptions);

async function transformPreviewBody(body: Record<string, unknown>) {
  return previewBodyPipe.transform(body, {
    type: 'body',
    metatype: PreviewAssessmentDto,
  });
}

describe('FR-001 tamper of a client-calculated total', () => {
  it('FR-001: a preview body carrying a client total is refused by the route validation pipe', async () => {
    await expect(
      transformPreviewBody({
        status: 'ENTERED',
        score: '17',
        contribution: '30.0',
        total: '100',
      }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('FR-001: a preview body of exact source values is accepted and carries no client total', async () => {
    const accepted = await transformPreviewBody({
      status: 'ENTERED',
      score: '17',
    });
    expect(accepted).toBeInstanceOf(PreviewAssessmentDto);
    expect(accepted).toEqual({ status: 'ENTERED', score: '17' });
    expect(Object.keys(accepted)).toEqual(['status', 'score']);
  });
});
