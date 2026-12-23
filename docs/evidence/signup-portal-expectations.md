# Sign-up portal test expectations, line by line

Reading review only; no portal file was changed and no portal test was run in this round.
Compared: `origin/dev` against this branch, `apps/portal/src/tests/components/onboarding/`.

## What the justifications rest on

- `INV-AUTHZ-554`: in `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` on this branch.
- `FR-027`, `FR-028`: feature 36 rows of the price list branch (`6f42399922`). **They are not on dev and not on this branch.**
- `OWNER-PRICE`: owner direction of 2026-12-22 on the price terms, recorded in the price list branch's evidence note. It is not on this branch and is not a clause.

**Finding.** Against the clauses on dev alone, no removed pricing line has a clause: every line marked `FR-027`, `FR-028`
or `OWNER-PRICE` is justified only by the unmerged price list. If sign-up merges first, those removals are lost checks
until the price list rows merge. The portal quote port also has no served price route on this branch, so these screens
show "not available" (S14).

No removed line is left without any justification. Two removed lines asserted test doubles only.

Counts: 35 removed expect lines and 54 added. A plain `+`/`-` diff count reads 56 added because two import lines name `expect`.

## CustomPlanPriceSummary.test.tsx: removed (20)

| # | dev line | Removed expect | Clause | Where it went |
|---|---|---|---|---|
| 1 | 56 | `expect(screen.queryByText('Selected Features')).toBeNull();` | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost) | kept as an absence check in P01 |
| 2 | 57 | `expect(screen.queryByText('SMS Communications')).toBeNull();` | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost) | kept as an absence check in P01 |
| 3 | 58 | `expect(screen.getByText('Student Seats (200 units)')).toBeInTheDocument();` | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost); FR-028 | seat charge replaced by the student count (P01) |
| 4 | 59 | `expect(screen.getByText('+5,000 KES')).toBeInTheDocument();` | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost) | per-unit surcharge replaced by rate and minimum (P01) |
| 5 | 60 | `expect(screen.getByText('Storage (GB) (10 units)')).toBeInTheDocument();` | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost) | storage charge removed; all modules included (P01) |
| 6 | 61 | `expect(screen.getByText('+1,000 KES')).toBeInTheDocument();` | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost) | surcharge replaced by the server subtotal (P01) |
| 7 | 62 | `expect(screen.getByText('6,500 KES')).toBeInTheDocument();` | FR-028 | local estimate replaced by the server total (P01) |
| 8 | 76 | `expect(screen.getByText('Total Monthly Cost')).toBeTruthy();` | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost) | P02 heading |
| 9 | 90 | `expect(screen.getByText(/5,000 KES/)).toBeTruthy();` | FR-028 | exact server decimal total (P03) |
| 10 | 104 | `expect(screen.getByText('Base Platform Fee')).toBeTruthy();` | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost) | P04: no setup fee, and the old heading is asserted absent |
| 11 | 106 | `expect(screen.getAllByText('2,000 KES').length).toBeGreaterThanOrEqual(1);` | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost); FR-028 | P04 rate and minimum |
| 12 | 120 | `expect(screen.getByText('per month')).toBeTruthy();` | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost); FR-028 | P05 checks term and month from the quote |
| 13 | 134 | `expect(screen.getByText('Selected Features')).toBeTruthy();` | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost) | P06 |
| 14 | 135 | `expect(screen.getByText('SMS Communications')).toBeTruthy();` | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost) | P06 |
| 15 | 149 | `expect(screen.queryByText('Selected Features')).toBeNull();` | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost) | kept as an absence check in P07 |
| 16 | 163 | `expect(screen.getByText('Capacity Charges')).toBeTruthy();` | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost) | P08 subtotal |
| 17 | 164 | `expect(screen.getByText(/Student Seats/)).toBeTruthy();` | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost); FR-028 | P08 student basis |
| 18 | 178 | `expect(screen.getByText(/Subject to approval/)).toBeTruthy();` | FR-028 | approval note replaced by immutable version and expiry (P09) |
| 19 | 192 | `expect(screen.getByText('+1,000 KES')).toBeTruthy();` | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost); FR-028 | optional surcharge replaced by exact or undetermined tax (P10) |
| 20 | 206 | `expect(screen.getByTestId('card')).toBeTruthy();` | none needed | it asserted a test double (mocked Card), no product behaviour; P11 asserts the real labelled summary and axe |

## CustomPlanPriceSummary.test.tsx: added (31)

| # | line | Added expect | Test | Clause |
|---|---|---|---|---|
| 1 | 13 | `expect(screen.queryByText('Selected Features')).not.toBeInTheDocument();` | P01 | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost); FR-028 |
| 2 | 15 | `expect(screen.queryByText('SMS Communications')).not.toBeInTheDocument();` | P01 | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost); FR-028 |
| 3 | 17 | `expect(screen.getByText('80 expected students in KE')).toBeInTheDocument();` | P01 | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost); FR-028 |
| 4 | 19 | `expect(screen.getByText('Per student: KES 100.00; minimum: KES 7500.00 per term')).toBeInTheDocument();` | P01 | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost); FR-028 |
| 5 | 21 | `expect(screen.getByText('All modules included')).toBeInTheDocument();` | P01 | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost); FR-028 |
| 6 | 23 | `expect(screen.getByText('Subtotal: KES 8000.00')).toBeInTheDocument();` | P01 | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost); FR-028 |
| 7 | 25 | `expect(screen.getByText('KES 8000.00 per term, prepaid')).toBeInTheDocument();` | P01 | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost); FR-028 |
| 8 | 31 | `expect(screen.getByRole('heading', { name: 'All modules included' })).toBeInTheDocument();` | P02 | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost) |
| 9 | 37 | `expect(screen.getByText('USD 64.000000 per term, prepaid')).toBeInTheDocument();` | P03 | FR-028 |
| 10 | 43 | `expect(screen.getByText('No setup fee. Quote expires: 2026-12-22T12:05:00Z')).toBeInTheDocument();` | P04 | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost); FR-028 |
| 11 | 45 | `expect(screen.getByText('Per student: KES 123.456789; minimum: KES 8123.456789 per term')).toBeInTheDocument();` | P04 | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost); FR-028 |
| 12 | 46 | `expect(screen.queryByText('Base Platform Fee')).not.toBeInTheDocument();` | P04 | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost); FR-028 |
| 13 | 52 | `expect(screen.getByText('KES 8000.00 per term, prepaid')).toBeInTheDocument();` | P05 | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost); FR-028 |
| 14 | 54 | `expect(screen.getByText('USD 160.00 per month, prepaid')).toBeInTheDocument();` | P05 | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost); FR-028 |
| 15 | 55 | `expect(screen.queryByText('KES 8000.00 per term, prepaid')).not.toBeInTheDocument();` | P05 | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost); FR-028 |
| 16 | 61 | `expect(screen.getByRole('heading', { name: 'All modules included' })).toBeInTheDocument();` | P06 | INV-AUTHZ-554; OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost) |
| 17 | 63 | `expect(screen.getByText('Trial: 45 days; SMS allowance: 9. Additional SMS is charged at cost.')).toBeInTheDocument();` | P06 | INV-AUTHZ-554; OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost) |
| 18 | 69 | `expect(screen.queryByText('Selected Features')).not.toBeInTheDocument();` | P07 | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost) |
| 19 | 75 | `expect(screen.getByText('Subtotal: KES 0.00')).toBeInTheDocument();` | P08 | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost); FR-028 |
| 20 | 77 | `expect(screen.getByText('0 active students in KE')).toBeInTheDocument();` | P08 | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost); FR-028 |
| 21 | 78 | `expect(screen.getByText('KES 7500.00 per term, prepaid')).toBeInTheDocument();` | P08 | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost); FR-028 |
| 22 | 84 | `expect(screen.getByText('Price version: price-2; region map: region-3')).toBeInTheDocument();` | P09 | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost); FR-028 |
| 23 | 85 | `expect(screen.getByText('No setup fee. Quote expires: 2026-12-22T12:05:00Z')).toBeInTheDocument();` | P09 | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost); FR-028 |
| 24 | 91 | `expect(screen.getByText('Tax: KES 12.345678')).toBeInTheDocument();` | P10 | FR-028 |
| 25 | 93 | `expect(screen.getByText('Tax has not been determined. No tax rate is assumed.')).toBeInTheDocument();` | P10 | FR-028 |
| 26 | 94 | `expect(screen.queryByText('Tax: KES 12.345678')).not.toBeInTheDocument();` | P10 | FR-028 |
| 27 | 100 | `expect(screen.getByLabelText('Server price list quote')).toBeInTheDocument();` | P11 | UX_SPEC accessibility; FR-027 |
| 28 | 101 | `expect((await runAxe(container)).violations).toEqual([]);` | P11 | UX_SPEC accessibility; FR-027 |
| 29 | 103 | `expect(screen.getByRole('alert')).toHaveTextContent('A server price list quote is required.');` | P11 | UX_SPEC accessibility; FR-027 |
| 30 | 104 | `expect(screen.queryByLabelText('Server price list quote')).not.toBeInTheDocument();` | P11 | UX_SPEC accessibility; FR-027 |
| 31 | 105 | `expect((await runAxe(container)).violations).toEqual([]);` | P11 | UX_SPEC accessibility; FR-027 |

## CustomPlanStep.test.tsx: removed (15)

| # | dev line | Removed expect | Clause | Where it went |
|---|---|---|---|---|
| 1 | 88 | `expect(screen.getByText('Build Your Custom Plan')).toBeTruthy();` | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost) | S01 |
| 2 | 93 | `expect(screen.getByText('Features')).toBeTruthy();` | FR-028 | S02 versions |
| 3 | 98 | `expect(screen.getByText('Capacity & Limits')).toBeTruthy();` | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost); FR-028 | S03 count and country |
| 4 | 103 | `expect(screen.getByTestId('price-summary')).toBeTruthy();` | none needed | it asserted a test double (mocked summary); S04 asserts the real one |
| 5 | 108 | `expect(screen.getByText('Back')).toBeTruthy();` | unchanged behaviour | S05 |
| 6 | 113 | `expect(screen.getByText('Continue to Payment')).toBeTruthy();` | INV-AUTHZ-554 (a school opens on a trial, with no payment step) | S06: the label is Continue; no clause names a label |
| 7 | 122 | `expect(onBack).toHaveBeenCalled();` | unchanged behaviour | S07, now exactly once by keyboard |
| 8 | 131 | `expect(onNext).toHaveBeenCalled();` | FR-028 | S08, now the exact quote after a second read |
| 9 | 137 | `expect(coreCheckbox.checked).toBe(true);` | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost) | S09: no checkbox exists to change entitlement |
| 10 | 138 | `expect(coreCheckbox.disabled).toBe(true);` | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost) | S09 |
| 11 | 144 | `expect(smsCheckbox.checked).toBe(false);` | INV-AUTHZ-554; OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost) | S10 trial length and SMS allowance |
| 12 | 149 | `expect(screen.getByText(/Base platform fee: 2,000 KES\/month/)).toBeTruthy();` | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost) | S11, and the old text is asserted absent |
| 13 | 154 | `expect(screen.getByTestId('input-max_seats')).toBeTruthy();` | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost); FR-028 | S12: the expected count goes to the quote port |
| 14 | 159 | `expect(screen.getByTestId('input-storage_gb')).toBeTruthy();` | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost) | S13: no capacity input |
| 15 | 164 | `expect(screen.getByText('Select the modules you need')).toBeTruthy();` | FR-027 | S14: unpublished price refuses and Continue stays disabled |

## CustomPlanStep.test.tsx: added (23)

| # | line | Added expect | Test | Clause |
|---|---|---|---|---|
| 1 | 22 | `expect(await screen.findByRole('heading', { name: 'All modules included' })).toBeInTheDocument();` | S01 | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost) |
| 2 | 28 | `expect(await screen.findByText('Price version: price-1; region map: region-1')).toBeInTheDocument();` | S02 | FR-028 |
| 3 | 34 | `expect(await screen.findByText('80 expected students in KE')).toBeInTheDocument();` | S03 | FR-028 |
| 4 | 40 | `expect(await screen.findByLabelText('Server price list quote')).toBeInTheDocument();` | S04 | FR-028 |
| 5 | 46 | `expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument();` | S05 | unchanged behaviour |
| 6 | 55 | `expect(screen.getByRole('button', { name: 'Continue' })).toBeInTheDocument();` | S06 | FR-027 |
| 7 | 56 | `expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();` | S06 | FR-027 |
| 8 | 58 | `await waitFor(() => expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled());` | S06 | FR-027 |
| 9 | 68 | `expect(onBack).toHaveBeenCalledOnce();` | S07 | unchanged behaviour |
| 10 | 77 | `await waitFor(() => expect(onNext).toHaveBeenCalledExactlyOnceWith(quoteFixture()));` | S08 | FR-028 |
| 11 | 78 | `expect(client.quote).toHaveBeenCalledTimes(2);` | S08 | FR-028 |
| 12 | 79 | `expect(client.quote).toHaveBeenNthCalledWith(2, { country: 'KE', expectedStudents: 80 });` | S08 | FR-028 |
| 13 | 85 | `expect(await screen.findByRole('heading', { name: 'All modules included' })).toBeInTheDocument();` | S09 | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost) |
| 14 | 87 | `expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();` | S09 | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost) |
| 15 | 93 | `expect(await screen.findByText('Trial: 30 days; SMS allowance: 12. Additional SMS is charged at cost.')).toBeInTheDocument();` | S10 | INV-AUTHZ-554; OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost) |
| 16 | 99 | `expect(await screen.findByText('Per student: KES 100.00; minimum: KES 7500.00 per term')).toBeInTheDocument();` | S11 | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost); FR-028 |
| 17 | 100 | `expect(screen.queryByText(/Base platform fee/i)).not.toBeInTheDocument();` | S11 | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost); FR-028 |
| 18 | 107 | `expect(client.quote).toHaveBeenCalledExactlyOnceWith({ country: 'KE', expectedStudents: 80 });` | S12 | FR-028 |
| 19 | 113 | `expect(await screen.findByText('Subtotal: KES 8000.00')).toBeInTheDocument();` | S13 | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost); FR-028 |
| 20 | 114 | `expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();` | S13 | OWNER-PRICE (all modules, per student with a minimum, prepaid, no setup fee, SMS at cost); FR-028 |
| 21 | 121 | `expect(await screen.findByText('Pricing is not available until a published price list is supplied for this school.')).toBeInTheDocument();` | S14 | FR-027 |
| 22 | 122 | `expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();` | S14 | FR-027 |
| 23 | 123 | `expect(onNext).not.toHaveBeenCalled();` | S14 | FR-027 |
