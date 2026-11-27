# Gate [39] — portal money currency ratchet (2026-11-26)

Clause: INV-MONEY-001 (`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`),
enforced by `scripts/check-portal-money-currency.mjs`.

## Reproduction (HEAD aaaea6e353, clean export)

    bare money-formatter calls: 48 (baseline 33)
    FAIL: new money figures invent a currency instead of reading it:

## Cause

Detector blind spot, not a product defect. Two portal modules ship a
*record* formatter named `formatMoney` whose only argument is a money value
that already carries its server currency:

- `apps/portal/src/pages/finance/adjustments/components/money-format-helper.ts`
  (`{ amount_minor, currency, exponent }`)
- `apps/portal/src/pages/finance/collection/collection-money.ts`
  (`{ amount, currency }`)

The checker models `formatMoney` as `formatMoney(amount, currency)` (currency
at argument 1), so each of the 17 one-argument record calls in the finance
adjustments/collection screens counted as "bare". Line-level diff of the
HEAD hit list against the draft hit list: exactly those 17 sites removed,
nothing added.

## Fix

- The two record formatters are renamed `formatLedgerMoney` and
  `formatCollectionMoney` (bodies unchanged; no display change: same string
  template, same decimal-string handling, no float parsing).
- The checker adds both names to `MONEY_FORMATTER` and checks them on
  argument 0: a missing argument, or an object literal without `currency`,
  is bare; any ISO literal inside the argument is a hardcoded currency.
  `formatMoney`/`formatCurrency` handling is unchanged, so the checker
  rejects everything it rejected before plus the new record shapes
  (8 new selftest cases; 61 -> 69).
- Planted file (5 calls: `formatCurrency(total)`, `formatMoney(row.money)`,
  `formatCollectionMoney({ amount })`, `formatLedgerMoney()`,
  `formatLedgerMoney({ ..., currency: 'KES' })`) gives
  `bare money-formatter calls: 35 (baseline 31)` and
  `hardcoded currency arguments: 1 (baseline 0)`.

## Baseline 33 -> 31 (tightening, measured)

The 33 was set in c8613a5d0d. Running the new checker over that tree gives
33; over the current tree 31. The two sites that are gone:
`pages/settings/CountryPresetPage.tsx` (`formatCurrency(1234.56)`) and
`pages/tertiary/TranscriptRequests.tsx` (`formatCurrency(request.fee_amount)`),
neither file calls a money formatter any more (`git log c8613a5d0d..HEAD`
on those files lists 59695b880c, 9550966ae3 and 814cc98a8d). Every other one
of the 31 is the
same site as in c8613a5d0d (line shifts only). No remaining site was hidden.
