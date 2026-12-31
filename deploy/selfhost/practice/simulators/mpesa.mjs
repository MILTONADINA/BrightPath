import { refuse, localUrl } from './runtime.mjs';

export function mpesa(state) {
  let expiresAt = 0;
  function validate(body) {
    refuse(String(body.BusinessShortCode) === '174379' && /^\d{14}$/.test(body.Timestamp));
    const expected = Buffer.from(`${body.BusinessShortCode}${state.passkey}${body.Timestamp}`).toString('base64');
    refuse(body.Password === expected, 'INVALID_AUTHENTICATION', 401);
  }
  return {
    route(req, url, body) {
      if (url.pathname === '/oauth/v1/generate' && req.method === 'GET') {
        refuse(url.searchParams.get('grant_type') === 'client_credentials');
        refuse(req.headers.authorization === `Basic ${Buffer.from(`practice:${state.basic}`).toString('base64')}`,
          'UNAUTHORIZED', 401);
        expiresAt = state.now + 3599000;
        return { access_token: state.auth, expires_in: '3599' };
      }
      refuse(req.headers.authorization === `Bearer ${state.auth}` && state.now < expiresAt, 'UNAUTHORIZED', 401);
      refuse(req.method === 'POST', 'NOT_FOUND', 404);
      validate(body);
      if (url.pathname === '/mpesa/stkpushquery/v1/query') {
        const record = state.records.get(body.CheckoutRequestID);
        refuse(record, 'RESOURCE_MISSING', 404);
        return { ...record.ack, ResultCode: record.result === null ? '1' : String(record.result),
          ResultDesc: record.result === null ? 'Pending (practice)' : record.description };
      }
      refuse(url.pathname === '/mpesa/stkpush/v1/processrequest', 'NOT_FOUND', 404);
      refuse(Number.isSafeInteger(Number(body.Amount)) && Number(body.Amount) > 0);
      refuse(['CustomerPayBillOnline', 'CustomerBuyGoodsOnline'].includes(body.TransactionType));
      refuse(/^254[17]\d{8}$/.test(String(body.PartyA)) && /^254[17]\d{8}$/.test(String(body.PhoneNumber)));
      refuse(String(body.PartyB) === '174379' && typeof body.AccountReference === 'string' &&
        /^[A-Za-z0-9]{1,12}$/.test(body.AccountReference) && typeof body.TransactionDesc === 'string' &&
        body.TransactionDesc.length > 0 && body.TransactionDesc.length <= 13);
      const target = localUrl(body.CallBackURL);
      state.requireRoom();
      const plan = state.nextPlan();
      if (plan.reject) return { httpStatus: 503, payload: { errorCode: 'SIMULATED_UNAVAILABLE' } };
      const ack = { MerchantRequestID: state.id('merchant'), CheckoutRequestID: state.id('ws_CO'),
        ResponseCode: '0', ResponseDescription: 'Success. Request accepted for processing',
        CustomerMessage: 'Success. Request accepted for processing' };
      const code = plan.outcome === 'success' ? 0 : 1032;
      const description = code === 0 ? 'The service request is processed successfully.' : 'Request canceled by user.';
      const result = { MerchantRequestID: ack.MerchantRequestID, CheckoutRequestID: ack.CheckoutRequestID,
        ResultCode: code, ResultDesc: description };
      if (code === 0) result.CallbackMetadata = { Item: [
        { Name: 'Amount', Value: Number(body.Amount) },
        { Name: 'MpesaReceiptNumber', Value: state.id('practice') },
        { Name: 'TransactionDate', Value: Number(new Date(state.now + plan.delayMs).toISOString().replace(/\D/g, '').slice(0, 14)) },
        { Name: 'PhoneNumber', Value: Number(body.PhoneNumber) },
      ] };
      const record = { ack, result: null, description };
      state.records.set(ack.CheckoutRequestID, record);
      state.queue({ Body: { stkCallback: result } }, plan, target, () => { record.result = code; });
      return ack;
    },
  };
}
