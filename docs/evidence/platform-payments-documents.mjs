import assert from 'node:assert/strict';
const urls = [
  'https://developer.safaricom.co.ke/apis/MpesaExpressSimulate',
  'https://developer.safaricom.co.ke/apis/MpesaExpressQuery',
  'https://developer.safaricom.co.ke/apis/TransactionStatus',
  'https://docs.stripe.com/api/payment_intents/create.md',
  'https://docs.stripe.com/api/payment_intents/retrieve.md',
  'https://docs.stripe.com/webhooks.md',
];
for (const url of urls) {
  const response = await fetch(url, {signal:AbortSignal.timeout(30000),redirect:'error'});
  assert.equal(response.status,200,url);
  const text = await response.text();
  const day = new Date().toISOString().slice(0,10);
  if (url.includes('safaricom')) {
    const match = text.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    assert.ok(match,'Daraja public page format changed: review the new document instead of assuming conformance');
    const page = JSON.parse(match[1]);
    assert.equal(page.props.pageProps.isAuthenticated,false);
    console.log(`OFFICIAL ${url} read ${day}: HTTP 200, unauthenticated portal shell; full request/response/callback conformance UNVERIFIED`);
  } else {
    assert.ok(text.length>1000,'empty Stripe document');
    console.log(`OFFICIAL ${url} read ${day}: HTTP 200, public Markdown documentation retrieved`);
  }
}
console.log('DOCUMENT REVIEW: no login, account creation, provider API or paid request performed');
