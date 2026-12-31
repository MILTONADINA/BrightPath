import { createHmac } from 'node:crypto';
import { refuse } from './runtime.mjs';

export function stripe(state) {
  const idempotency = new Map();
  function complete(record, plan) {
    const object = { ...record, status: plan.outcome === 'success' ? 'succeeded' : 'requires_payment_method',
      amount_received: plan.outcome === 'success' ? record.amount : 0, last_payment_error: null };
    if (plan.outcome === 'fail') object.last_payment_error = { code: 'card_declined', message: 'Simulated decline' };
    const event = { id: state.id('evt'), object: 'event', created: Math.floor(state.now / 1000),
      livemode: false, type: plan.outcome === 'success' ? 'payment_intent.succeeded' : 'payment_intent.payment_failed',
      data: { object } };
    state.queue(event, plan, state.callbackUrl, () => Object.assign(record, object));
    record.status = 'processing';
  }
  return {
    headers(event) {
      const timestamp = Math.floor(state.now / 1000);
      const mac = createHmac('sha256', state.signingSecret).update(`${timestamp}.${event.body}`).digest('hex');
      return { 'stripe-signature': `t=${timestamp},v1=${mac}` };
    },
    route(req, url, body) {
      refuse(req.headers.authorization === `Bearer ${state.auth}`, 'UNAUTHORIZED', 401);
      const match = /^\/v1\/payment_intents\/([^/]+)(\/confirm)?$/.exec(url.pathname);
      if (match && req.method === 'GET' && !match[2]) {
        const record = state.records.get(match[1]);
        refuse(record, 'RESOURCE_MISSING', 404); return record;
      }
      const create = url.pathname === '/v1/payment_intents' && req.method === 'POST';
      const confirm = match && match[2] && req.method === 'POST';
      refuse(create || confirm, 'NOT_FOUND', 404);
      const key = req.headers['idempotency-key'];
      const fingerprint = JSON.stringify([url.pathname, Object.entries(body).sort(([a], [b]) => a.localeCompare(b))]);
      if (key && idempotency.has(key)) {
        const prior = idempotency.get(key);
        refuse(prior.fingerprint === fingerprint, 'IDEMPOTENCY_MISMATCH', 409);
        return prior.response;
      }
      refuse(!key || idempotency.size < state.limit, 'CAPACITY_REACHED', 429);
      state.requireRoom();
      let record;
      if (create) {
        refuse(/^\d+$/.test(String(body.amount)) && Number(body.amount) > 0 && Number(body.amount) <= 99999999);
        refuse(typeof body.currency === 'string' && /^[a-z]{3}$/.test(body.currency));
        refuse(body.confirm === undefined || ['true', 'false', true, false].includes(body.confirm));
        record = { id: state.id('pi'), object: 'payment_intent', amount: Number(body.amount),
          amount_received: 0, currency: body.currency, status: 'requires_confirmation', livemode: false,
          metadata: Object.fromEntries(Object.entries(body).filter(([k]) => /^metadata\[[^\]]+\]$/.test(k))
            .map(([k, v]) => [k.slice(9, -1), v])) };
      } else {
        record = state.records.get(match[1]);
        refuse(record, 'RESOURCE_MISSING', 404);
        refuse(['requires_confirmation', 'requires_payment_method'].includes(record.status), 'INVALID_STATE', 409);
      }
      const plan = state.nextPlan();
      const response = plan.reject ? { httpStatus: 503, payload: { error: { code: 'api_error' } } } : null;
      if (!plan.reject) {
        state.records.set(record.id, record);
        if (confirm || body.confirm === true || body.confirm === 'true') complete(record, plan);
      }
      const result = response ?? structuredClone(record);
      if (key) idempotency.set(key, { fingerprint, response: structuredClone(result) });
      return result;
    },
  };
}
