import { PrincipalController } from './principal.controller';
import { StaffController } from '../staff/staff.controller';
import { PrincipalLeaveRequestsCountDto } from './dto/principal-approvals-page.dto';

const API_RESPONSE = 'swagger/apiResponse';

type ResponseMeta = Record<string, { type?: unknown }>;

function responses(target: object): ResponseMeta {
  const meta: unknown = Reflect.getMetadata(API_RESPONSE, target);
  return (meta ?? {}) as ResponseMeta;
}

describe('role-guarded endpoints publish 403', () => {
  it('GET principal/approvals/leave-requests/count: 403 and typed 200', () => {
    const meta = responses(PrincipalController.prototype.leaveRequestsCount);
    expect(Object.keys(meta)).toEqual(
      expect.arrayContaining(['200', '400', '401', '403', '404', '503']),
    );
    expect(meta['200']?.type).toBe(PrincipalLeaveRequestsCountDto);
  });

  it('PATCH staff/:id publishes 403', () => {
    expect(Object.keys(responses(StaffController.prototype.update))).toEqual(
      expect.arrayContaining(['200', '400', '401', '403', '404', '503']),
    );
  });
});
