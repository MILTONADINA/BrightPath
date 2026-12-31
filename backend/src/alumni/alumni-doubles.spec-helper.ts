import { AuditService } from '../audit/audit.service';
import { prismaClientDouble } from '../common/testing/prisma-double.spec-helper';

/** One unconnected client per spec file: nothing here ever queries it. */
const client = prismaClientDouble({});

/**
 * A real AuditService whose one write is the spec's recorder: what the unit
 * passes reaches `logAwait` unchanged. Not a jest spy, which would keep every
 * service of a file alive until the mocks are restored.
 */
export function auditOver(logAwait: jest.Mock): AuditService {
  const audit = new AuditService(client);
  const write: AuditService['logAwait'] = async (...asked) => {
    await logAwait(...asked);
  };
  Object.defineProperty(audit, 'logAwait', { value: write });
  return audit;
}
