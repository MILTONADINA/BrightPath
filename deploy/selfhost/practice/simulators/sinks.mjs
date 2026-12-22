import { refuse } from './runtime.mjs';

export function email(state) {
  return {
    route(req, url, body) {
      refuse(req.headers.authorization === `Bearer ${state.auth}`, 'UNAUTHORIZED', 401);
      refuse(req.method === 'POST' && url.pathname === '/emails', 'NOT_FOUND', 404);
      const recipients = Array.isArray(body.to) ? body.to : [body.to];
      refuse(typeof body.from === 'string' && body.from.includes('@') && recipients.length > 0 &&
        recipients.length <= 50 && recipients.every((r) => typeof r === 'string' && r.includes('@')));
      refuse(typeof body.subject === 'string' &&
        (typeof body.html === 'string' || typeof body.text === 'string'));
      // Remote attachments/templates are deliberately not fetched or silently ignored.
      refuse(Object.keys(body).every((k) => ['from', 'to', 'subject', 'html', 'text', 'reply_to'].includes(k)),
        'UNSUPPORTED_FIELD');
      state.requireRoom();
      const plan = state.nextPlan();
      if (plan.reject) return { httpStatus: 503, payload: { name: 'application_error', message: 'Simulated refusal' } };
      const id = state.id('email');
      state.records.set(id, { id });
      state.queue({ id, provider: 'email', status: plan.outcome === 'success' ? 'captured' : 'failed',
        message: body }, plan, null);
      return { id };
    },
  };
}
export function sms(state) {
  return {
    route(req, url, body) {
      refuse(req.headers.apikey === state.auth, 'UNAUTHORIZED', 401);
      refuse(req.method === 'POST' && url.pathname === '/version1/messaging', 'NOT_FOUND', 404);
      refuse(body.username === 'practice' && typeof body.message === 'string' && body.message.length > 0);
      const numbers = typeof body.to === 'string' ? body.to.split(',') : [];
      refuse(numbers.length > 0 && numbers.length <= 50 && numbers.every((n) => /^\+\d{8,15}$/.test(n)));
      refuse(Object.keys(body).every((k) => ['username', 'to', 'from', 'message', 'bulkSMSMode', 'enqueue'].includes(k)),
        'UNSUPPORTED_FIELD');
      state.requireRoom();
      const plan = state.nextPlan();
      if (plan.reject) return { httpStatus: 503, payload: { error: 'SIMULATED_UNAVAILABLE' } };
      const id = state.id('sms');
      const recipients = numbers.map((number) => ({ number, status: plan.outcome === 'success' ? 'Success' : 'Failed',
        statusCode: plan.outcome === 'success' ? 101 : 500, messageId: state.id('AT'), cost: 'KES 0.0000' }));
      state.records.set(id, { id });
      state.queue({ id, provider: 'sms', status: plan.outcome === 'success' ? 'captured' : 'failed',
        message: body, recipients }, plan, null);
      return { httpStatus: 201, payload: { SMSMessageData: { Message: 'Practice sink only', Recipients: recipients } } };
    },
  };
}
