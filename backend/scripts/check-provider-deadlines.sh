#!/usr/bin/env bash
# INV-SEC-125 diagnostic acceptance/preservation battery, not canonical coverage.
set -euo pipefail
cd "$(dirname "$0")/.."
export NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules${NODE_PATH:+:$NODE_PATH}"
specs=(
  src/ai/ai-client-deadline.spec.ts
  src/ai/ai.service.spec.ts
  src/common/provider-http-deadline.helper.spec.ts
  src/finance/provider-egress-refusal-deadline.spec.ts
  src/finance/momo-http-deadline.spec.ts
  src/finance/finance-momo.service.spec.ts
  src/finance/provider-egress.ssrf.spec.ts
  src/settings/settings-meta-refusal-deadline.spec.ts
  src/finance/finance-http-deadline.spec.ts
  src/integrations/integrations-http-deadline.spec.ts
  src/settings/settings-meta-deadline.spec.ts
  src/queues/webhook-http-deadline.spec.ts
  src/finance/finance-gateway-settings.service.spec.ts
  src/finance/mpesa-stk-push.helper.spec.ts
  src/finance/stripe-pending-intent.helper.spec.ts
  src/finance/stripe-intent-initiation.helper.spec.ts
  src/finance/stripe-refund.util.spec.ts
  src/finance/stripe-refund-reservation.helper.spec.ts
  src/finance/subscription-stripe-provider.helper.spec.ts
  src/finance/subscription-stripe-payment.service.spec.ts
  src/finance/finance-gateway-stripe.service.spec.ts
  src/integrations/integrations-test.service.spec.ts
  src/integrations/integrations-messaging-test.service.spec.ts
  src/integrations/integrations-messaging-test.fr-006.spec.ts
  src/settings/settings-comms-whatsapp-claim.helper.spec.ts
  src/queues/provider-webhook-delivery.helper.spec.ts
  src/queues/processors/webhook.processor.spec.ts
  src/queues/processors/webhook.processor.cov.spec.ts
  src/platform/platform-webhook-test.service.spec.ts
  src/platform/platform-webhook-test.service.cov.spec.ts
  src/integrations/webhooks.FR-002.spec.ts
  src/integrations/webhooks.FR-004.spec.ts
  src/finance/payment-provider-status-deadline.spec.ts
  src/finance/momo-request-deadline.spec.ts
  src/common/provider-egress-deadline.helper.spec.ts
  src/queues/processors/import.processor.egress.spec.ts
  src/common/egress-guard.refusal-classes.spec.ts
  src/integrations/webhooks.FR-013.spec.ts
)
if npx jest --runTestsByPath "${specs[@]}" --maxWorkers=2; then
  printf 'PROVIDER_DEADLINE_BATTERY_EXIT=0\n'
else
  rc=$?
  printf 'PROVIDER_DEADLINE_BATTERY_EXIT=%s\n' "$rc"
  exit "$rc"
fi
