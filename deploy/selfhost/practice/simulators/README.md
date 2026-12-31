# Practice-only provider simulators

These are synthetic, memory-only local services, not provider sandboxes, payment
verification authority, release admission, or real email/SMS delivery. They close
this lane's simulator parts of signup-trace G06/G12/G13; they do not close the
product journeys in that trace. The current job's trial/commercial directions
supersede the older trace's no-trial proposal, but no commercial policy is encoded
here. School subscriptions and parent fee collection remain separate callers.

## Start and stop

Use the repository's Node runtime (package.json requires Node >=22.19.0).
No package, provider account, external API credential, Docker or migration is needed.
From the repository root, run one service per terminal:

    node deploy/selfhost/practice/simulators/server.mjs stripe --practice 0 http://127.0.0.1:9101/stripe
    node deploy/selfhost/practice/simulators/server.mjs mpesa --practice 0
    node deploy/selfhost/practice/simulators/server.mjs email --practice 0
    node deploy/selfhost/practice/simulators/server.mjs sms --practice 0

Port 0 selects a free ephemeral port; readiness prints only the provider and local
URL. Supply your own free callback port, never 8080. Ctrl-C or SIGTERM closes that
process. Stopping loses all objects, plans, captures and ephemeral credentials.
Never persist the session reply, redirect it to a log, or put it on a command line.

For a custodian running in-process, import `startProvider` from `server.mjs` and
`MARKER` from `runtime.mjs`, call
`startProvider(provider, { marker: MARKER, port: 0, callbackUrl, limit: 500 })`,
and retain the returned `{ url, close() }`. The marker is
`practice-evidence-only-never-ac-012`, consistent with the existing practice
contract at `../README.md:18-32`. Omission refuses startup. This is a separate local
simulator, not a change to the backend's admission or email-sink guard.

Only literal IPv4 loopback is bound/accepted. Callbacks must use HTTP on
127.0.0.1 with an explicit non-8080 port; no DNS, remote hosts, TLS, userinfo,
fragments or redirects. Consequently these services are not directly reachable
from a Docker container's separate network namespace. Later stack integration must
supply an explicitly reviewed local transport boundary, not widen these servers
onto all interfaces or change production provider URLs.

## Session and control port

A trusted local orchestrator reads `GET /__sim/session` once into memory. It gets
`provider`, `now` (virtual epoch milliseconds), `auth`, `signingSecret`, `basic`,
and `passkey`, all generated at startup except the provider and clock. Only Stripe
uses `signingSecret`; M-Pesa callbacks have no invented signature. Stripe/email
use `Authorization: Bearer <auth>`; SMS uses `apikey: <auth>`.

Control endpoints require `Authorization: Bearer <auth>`:

| Method/path | Body/result |
| --- | --- |
| POST /__sim/plan | Queue a plan for the next valid initiation/confirmation |
| POST /__sim/advance | `{ "ms": 5000 }`; move virtual time forward |
| GET /__sim/events | `events`: delivery id, immutable body, due time, attempts, delivered, exhausted |
| POST /__sim/dispatch | `{ "ids": [<delivery id>, ...] }`; attempt those due events in exactly that order |
| GET /__sim/captures | `captures`: email/SMS messages and synthetic outcome, in observed delivery order |

Plan fields (all optional):

    { "outcome": "success", "reject": false, "delayMs": 0,
      "duplicates": 0, "retryMs": [1000, 2000, 4000] }

`outcome: "fail"` produces a payment decline/cancellation or failed capture.
`reject: true` returns HTTP 503 without creating an object/event; the caller can
retry. Plans are FIFO, consumed only after request validation. Defaults mean
success, no duplicates and no initial delay. `duplicates: 1` delivers the exact
same body twice, with stable provider object/event IDs, on separate dispatches.
`delayMs` prevents early dispatch. To reorder, dispatch the later-created delivery
id first, or send `[secondId, firstId]` in one batch. No wall-clock sleeps needed.

A non-2xx callback (including redirect), connection error or one-second socket
timeout schedules the next attempt using `retryMs`. Advance time and dispatch
again. Stripe re-signs the same body at the new virtual timestamp. When delays are
exhausted, `exhausted` is true and `delivered` remains false; nothing is silently
reported delivered. Concurrent dispatch cannot claim the same event twice.
The controlled retry schedule is a test mechanism, not a claim to reproduce
provider wall-clock backoff. Email/SMS retries are explicit caller retry after
initiation refusal; their sink capture does not contact a recipient/provider.

There is no automatic worker: dispatch drives provider completion and transport
attempts. Payment state changes once, before the first callback attempt,
independently of whether the receiver accepts it. Old duplicate snapshots cannot
regress the provider's current state. Time advancement alone does not settle anything.
Use real wall time initially when connecting a verifier with freshness checks, or
inject the same virtual clock into the local receiver. Duplicate snapshots can be
stale by design. No simulator state is evidence of a real payment.

## Provider-facing port and limits

### Stripe

* POST `/v1/payment_intents`: JSON or form `amount` in positive integer minor units
  (maximum eight digits), lowercase three-letter `currency`, optional `confirm`,
  optional form-style `metadata[name]` entries. No card/PAN data is handled.
* POST `/v1/payment_intents/:id/confirm`: confirm a created/retryable object.
* GET `/v1/payment_intents/:id`: current simulated state.
* `Idempotency-Key` caches the first executed status/body, including injected 503;
  changing parameters/path under that key returns 409. A fresh request is not a
  replayed creation. Records return `livemode: false`.
* Confirmation returns `processing`; dispatch changes it to `succeeded` (with
  `amount_received`) or `requires_payment_method` (with `card_declined`). Webhooks
  are `payment_intent.succeeded` / `payment_intent.payment_failed`, with a stable
  event id and `data.object` snapshot. Header `Stripe-Signature` is
  `t=<seconds>,v1=<HMAC-SHA256(timestamp + '.' + exact UTF-8 body)>`.

Bounded subset only: no Checkout Sessions, full Stripe object schema, SDK/version
negotiation, currency-specific minimum/conversion tables, 3DS or refunds. These
are not requirements of the requested payment-creation/webhook simulator. The
integration owner must choose this port deliberately, not point an arbitrary
Stripe SDK method at it and assume full API parity.

### M-Pesa

* GET `/oauth/v1/generate?grant_type=client_credentials`, Basic auth assembled at
  runtime from `practice:<basic>`, returns `access_token` and `expires_in: "3599"`.
* POST `/mpesa/stkpush/v1/processrequest`: the Daraja fields
  `BusinessShortCode`, `Password`, `Timestamp`, `TransactionType`, `Amount`,
  `PartyA`, `PartyB`, `PhoneNumber`, `CallBackURL`, `AccountReference`,
  `TransactionDesc`. The synthetic shortcode is 174379; assemble Password at
  runtime as base64(shortcode + generated passkey + Timestamp). Bearer auth expires
  on the virtual clock. KES whole-number amounts; account/description length bounds.
* Acknowledgment contains `MerchantRequestID`, `CheckoutRequestID`,
  `ResponseCode: "0"`; acceptance is not settlement. Callback is
  `Body.stkCallback` with matching IDs and numeric ResultCode 0 or 1032. Only success
  contains CallbackMetadata.Item with Amount, MpesaReceiptNumber, TransactionDate
  and PhoneNumber. Practice receipt IDs are explicitly synthetic; timestamps use
  virtual completion time encoded in UTC for repeatability.
* POST `/mpesa/stkpushquery/v1/query`: authenticates the same merchant/password,
  looks up CheckoutRequestID, returns string ResultCode after completion. Before
  dispatch, the explicit practice-only response is ResultCode "1" and
  ResultDesc "Pending (practice)". Do not interpret that placeholder as a documented
  Daraja pending code, payment evidence, or an amount/receipt verification API.

No provider-guaranteed initiation idempotency or signed callbacks is asserted.
Callbacks, duplicate/late/retry/reordered transports are fault injections; the
cited Daraja documentation does not promise Stripe-style retries or authenticity.
Backend admission, merchant/quote/amount binding, independent reconciliation and
trusted ingress remain the integration owner's responsibility.

### Email and SMS

Email POST `/emails` accepts the Resend subset `from`, `to` (string/array, max 50),
`subject`, `text`/`html` and optional `reply_to`; returns `{ id }` on acceptance.
Remote attachments, templates and unsupported fields refuse instead of fetching
bytes or pretending they were delivered. Captures retain the exact submitted
message; status is `captured` or `failed`, never an actual mailbox delivery claim.
This is HTTP capture, not SMTP or a replacement for real mailbox-ownership proof.

SMS POST `/version1/messaging` accepts form or JSON `username: "practice"`,
comma-separated international `to` numbers, `message`, optional `from`,
`bulkSMSMode`, `enqueue`. Returns HTTP 201 with SMSMessageData.Recipients containing
number, messageId, status, statusCode and zero practice cost. Success statusCode
101; failure 500 is explicitly a synthetic fault, not an asserted carrier error.
The exact message and per-recipient results are retained in the sink. No SMS is sent.

## Custody and refusal boundary

The session bootstrap is intentionally accessible to local processes. It is NOT
an authentication boundary against another OS user or a hostile process on this
host. Use synthetic identities/content only on a trusted practice host. Never
proxy this port to a browser, public interface, pilot or production. Origin-bearing
requests and non-local Host/peer values refuse; no CORS is provided. Provider
credentials are never read from environment/files or forwarded anywhere.

Each process defaults to 500 records/events/plans/idempotency entries, capped at
that value (including cached initiation errors). Request
bodies are bounded to 64 KiB, JSON must be an object, duplicate count to five,
retry delays to five entries and each delay/time increment to one day. Captures
are bounded by the bounded event count and duplicate count. At capacity, restart
the disposable service. There is no durable storage, retention/reaper policy,
tenant/business authority, API fallback, admission catalogue entry or production
module registration in this lane. No generated API contract is touched.

## Official sources and behavioural mapping

Read before implementation. Links describe provider wire shapes, not release
permission. No external package or implementation was copied into this lane.

| Source and section | Behaviour |
| --- | --- |
| https://docs.stripe.com/api/payment_intents/create — Parameters (`amount`, `currency`, `confirm`) | Creation/confirmation subset and minor-unit amounts |
| https://docs.stripe.com/api/idempotent_requests — Idempotent requests | Cached first status/body, retry and parameter mismatch |
| https://docs.stripe.com/webhooks/signature — Check the request body; `v1` HMAC | Exact raw bytes, generated endpoint signing secret |
| https://docs.stripe.com/webhooks — Automatic retries; Manual retries; Event ordering; Handle duplicate events; Preventing replay attacks | Stable duplicate IDs, non-2xx retry, arbitrary order, timestamp re-signing |
| https://github.com/stripe/stripe-node/blob/master/src/Webhooks.ts — generateTestHeaderString / makeHMACContent | Header/payload construction cross-check; no source copied |
| https://developer.safaricom.co.ke/apis/Authorization — Authorization API, Request/Response Body | Basic auth, client_credentials, expiry |
| https://developer.safaricom.co.ke/apis/MpesaExpressSimulate — Lipa Na M-Pesa Online API, Request Parameter Description, Response Body, Result Body, Unsuccessful results body structure | STK request validation, acceptance IDs, success metadata, cancellation 1032 without metadata |
| https://developer.safaricom.co.ke/apis/MpesaExpressQuery — Request Body / Response Body | Status-query request and string result codes |
| https://resend.com/docs/api-reference/emails/send-email.md — Body Parameters / response | HTTP email acceptance/capture subset |
| https://github.com/AfricasTalkingLtd/africastalking-node.js/blob/master/README.md — SMS / send | Recipient/message inputs |
| https://github.com/AfricasTalkingLtd/africastalking-node.js/blob/master/lib/sms.js — `_send` request mapping and 201 handling | Form transport, apikey header, provider-compatible acceptance container |

Daraja's legacy `/APIs/...` and `/Documentation` paths returned 404. Read-only
public documentation was retrieved through the current portal's
`POST https://developer.safaricom.co.ke/api/graphql`, using its published
`GetAPIs` / `GetApiDocumentation` queries (`getApis` / `populateApi`) and aliases
Authorization, MpesaExpressSimulate, MpesaExpressQuery. This fetches documentation
only, not a payment API. Africa's Talking documentation pages returned 403, so its
linked official SDK documentation/request mapping was read instead. Future source
probes should extract headings/parameter definitions, not print raw provider sample
credential fields or bundled page configuration.

## Self-tests and break/restore proofs

Run each file separately (no external packages used by these tests):

    node --test --test-reporter=tap --test-concurrency=1 deploy/selfhost/practice/simulators/stripe.test.mjs
    node --test --test-reporter=tap --test-concurrency=1 deploy/selfhost/practice/simulators/mpesa.test.mjs
    node --test --test-reporter=tap --test-concurrency=1 deploy/selfhost/practice/simulators/email.test.mjs
    node --test --test-reporter=tap --test-concurrency=1 deploy/selfhost/practice/simulators/sms.test.mjs
    node --test --test-reporter=tap --test-concurrency=1 deploy/selfhost/practice/simulators/runtime.test.mjs
    node deploy/selfhost/practice/simulators/mutation-proof.mjs

Provider self-tests exercise actual loopback HTTP transports. Runtime self-tests
also spawn the CLI and assert exact message fields on the receiving side, refuse
browser/Host/credential/input/capacity violations, serialize competing dispatches,
and refuse redirect following. A bounded-retry failure remains visibly exhausted.
The mutation runner creates isolated source copies under
`~/.hermes/cache/scratch`, explicitly chooses TAP, checks unique replacement
anchors, and requires a named failing assertion for every mutation. It never edits
the checkout, runs at most one child suite at a time and prints no credential or
raw payload on failures. Copies are disposable source-only proof material.
