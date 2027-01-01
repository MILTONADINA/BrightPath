/**
 * INV-TENANCY-099: the operator-evidence rows (feature 55 US-55.5). The real
 * route and guard run over the module's in-memory roster and grant.
 */
import {
  CAPABILITY,
  OUTSIDER,
  operatorEvidenceWorld,
} from '../../audit/operator-evidence/operator-evidence.spec-helper';
import { OperatorEvidenceGuard } from '../../audit/operator-evidence/operator-evidence.guard';
import { NOW } from '../../auth/role-grants/authority-source.spec-helper';
import { requireGuard, type Prover } from './G3.3.row-kit.spec-helper';

type Options = Parameters<typeof operatorEvidenceWorld>[0];

export const proveOperatorEvidence: Prover = async (route) => {
  requireGuard(route, OperatorEvidenceGuard);
  const [method, path] = route.binding.split(' ');
  const url = path.replace('/api/v1', '');
  const write = method === 'POST';
  const send = async (options: Options = {}, as: object = {}) => {
    jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate'] });
    try {
      const w = await operatorEvidenceWorld(options);
      Object.assign(w.user, as);
      const answer = write
        ? await w
            .http()
            .post(url)
            .send({
              intent_id: '66666666-6666-4666-8666-666666666666',
              operation_id: 'audit.operation_evidence.read',
              link_kind: 'requirement',
              result_digest: 'a'.repeat(64),
            })
        : await w
            .http()
            .get(url)
            .query(
              url.endsWith('records')
                ? { operation_id: 'audit.operation_evidence.read' }
                : {},
            );
      await w.app.close();
      return String(answer.status);
    } finally {
      jest.useRealTimers();
    }
  };
  const admitted = write ? '201' : '200';
  return {
    actual: {
      holder: await send(),
      noGrant: await send({ platformGrant: false }),
      noDuty: await send({ rostered: false }),
      otherPerson: await send({}, { sub: OUTSIDER }),
      support: await send({}, { actorSub: OUTSIDER }),
      ...(write ? { noFactor: await send({ stepUp: false }) } : {}),
      capability: CAPABILITY,
    },
    expected: {
      holder: admitted,
      noGrant: '403',
      noDuty: '403',
      otherPerson: '403',
      support: '403',
      ...(write ? { noFactor: '403' } : {}),
      capability: 'ops.operation_evidence.record',
    },
  };
};
