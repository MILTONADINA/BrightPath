# For the approver-grants job: verifier finding F2

`namedApproverRefused` (backend/src/approver-grants/named-approver-check.helper.ts)
puts `family` and `next_action` beside the code. The production error filter
drops both, so a caller other than the routes below never gets the
invite-and-name prompt. That file is yours; wave c2 did not edit it.

## Patch

`docs/evidence/b86-wave-c2-approver-prompt.patch` (checked with
`git apply --check` on the wave c2 head). No existing spec asserts the old
message `No approver named yet` from this helper.

The registry class that lets `family` and `next_action` through,
`APPROVER.NOMINATION.REQUIRED`, is in wave c2's
`backend/src/common/errors/`; the patch needs it.

## Test to add, as `backend/src/approver-grants/named-approver-prompt.spec.ts`

```ts
/** FR-027: the invite-and-name prompt survives the production error filter. */
import { Controller, Get, type INestApplication, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { namedApproverRefused } from './named-approver-check.helper';

@Controller('prompt')
class Prompt {
  @Get()
  refuse() {
    return namedApproverRefused('APPROVER_NOT_NAMED_YET', 'decision_vocabularies');
  }
}

describe('a school with no named approver, on the wire', () => {
  let app: INestApplication;
  beforeAll(async () => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const module = await Test.createTestingModule({
      controllers: [Prompt],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });
  afterAll(async () => {
    await app.close();
    jest.restoreAllMocks();
  });

  it('carries the code, the family and what to do next', async () => {
    const response = await request(app.getHttpServer())
      .get('/prompt')
      .expect(403);
    expect(response.body.error).toMatchObject({
      code: 'APPROVER_NOT_NAMED_YET',
      message:
        'No approver named yet. Invite a person and name them as an approver.',
      details: {
        family: 'decision_vocabularies',
        next_action: 'invite_and_name_approver',
      },
    });
  });
});
```

## Runs on wave c2 (temporary files, removed afterwards)

- against the helper as it is: `Tests: 1 failed, 1 total`
  (`+ "message": "No approver named yet"`, no `details`)
- against a copy of the function with the patch: `Tests: 1 passed, 1 total`

## What wave c2 does on its own routes

The five university governance controllers restate the refusal
(`backend/src/university/approver-prompt.interceptor.ts`), proven through the
production filter in `university-approver-prompt.spec.ts`. The boarding and HR
refusal already carries the prompt. The interceptor can go once the patch is in.
