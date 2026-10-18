# BrightPath UX and Service-Design Specification

> **Document ID:** BP-SPEC-UX
> **Version:** 2.0-draft.1
> **Content date:** 2026-09-04
> **Status:** CONTROLLED DRAFT. The safety and accessibility invariants below
> constrain implementation now. Market assumptions, numeric budgets, provider
> choices, screen availability and pilot behavior remain owner/profile-gated.
> **Approval receipt:** PENDING — approval must bind these exact bytes.
> **Related:** [PRODUCT_SPEC.md](../../product/PRODUCT_SPEC.md) ·
> [NATIVE_APP_ARCHITECTURE.md](../NATIVE_APP_ARCHITECTURE.md) ·
> [API_DESIGN_SPEC.md](API_DESIGN_SPEC.md) ·
> [PREFLIGHT_CHECKLIST.md](../PREFLIGHT_CHECKLIST.md)

This specification describes observable experience and handoff evidence. It
does not make a capability available, replace the generated API contract, or
turn a discovery sketch into product policy.

## 1. Evidence before design

Claims about African users, devices, connectivity, languages, literacy,
disability, class size, payment rails or competitors are research hypotheses
until a retained source or reproducible primary-source query records:

- evidence ID, source identity and bytes/metadata, access date and conflicts;
- country, institution type, actor/cohort and sampling/method limitations;
- the decision the evidence informs and what observation would falsify it; and
- review by the responsible product/UX, accessibility, safeguarding, legal or
  operations owner.

Representative contextual inquiry and task testing in the selected pilot
outweigh an unsupported continental average. Research may inform a release
profile; it may not support a universal marketing claim.

`UX-EVIDENCE-AC-001` — A profile-dependent layout, channel, device, language,
budget or workflow claim cites current evidence applicable to that profile, or
is marked `PENDING` and cannot be used as release acceptance.

## 2. Experience contract

Every enabled journey has a versioned service-design record containing:

| Field | Required meaning |
| --- | --- |
| Outcome | Actor, starting state, observable completion and prohibited harm |
| Authority | Tenant, school, resource, relationship, purpose and operation scope |
| Surface | Marketing, portal, native or supplemental PWA, with a reason |
| States | Every applicable state from section 3, including recovery |
| Offline boundary | What can be viewed/authored locally and what requires current server/provider authority |
| Data boundary | Minimum fields, classification, retention and irreversible export/share warning |
| Accessibility | Input, focus, semantics, scaling, contrast, motion and assistive-technology behavior |
| Localization | Locale/script/direction, calendar, timezone, names, addresses, phone and money |
| Evidence budget | Representative device/network, time/error/byte/memory/battery thresholds and measurement method |
| Release gate | Stable requirement/AC/`catalogue_operation_id` mappings and current profile state |
| Recovery | User/operator path for rejection, conflict, indeterminate effect, revocation and data loss |

Navigation and calls to action are derived from the signed/profile-gated
capability projection after the release-trust ADR is accepted. A hidden control
is not authorization. A disabled or unapproved feature has no routable success
path, stale deep-link bypass, background task or misleading empty card.

`UX-JOURNEY-AC-001` — A fresh-context reviewer can start from the approved
actor state, complete the outcome on the target surface, and distinguish every
applicable failure/recovery state without relying on implementation knowledge.

## 3. Complete interaction state model

Every interactive journey explicitly evaluates these states; `N/A` requires a
reason, approver and evidence:

| State | Required presentation and behavior |
| --- | --- |
| Initial/unknown | Do not infer empty, authorized or connected |
| Loading/reconciling | Perceivable progress that respects reduced motion; content is not fabricated |
| Authorized data | Scope and authoritative/freshness point are clear where material |
| Empty | Truthful cause and next authorized action; demo data is visibly isolated |
| Local draft | Not queued or committed; safe edit/discard behavior |
| Locally retained intent | Durable only on this device; physical-device-loss RPO is explicit |
| Pending/queued | Catalogue operation type plus distinct intent/effect identities, age and status/recovery detail are durable |
| Committed/already committed | Requires authoritative receipt; duplicate replay returns the original result |
| Stale | Last-confirmed context, risk and permitted action are visible |
| Rejected | Safe reason, retained intent and correction/discard/appeal path |
| Conflict | Local and authoritative versions are preserved for the domain-specific resolver |
| Indeterminate | Never invite a non-idempotent repeat; provide status/reconciliation |
| Empty while offline | Explain that no authorized projection is available and what connectivity is needed |
| Unauthorized/revoked | Lock, quarantine or purge protected content before redirect/support |
| Degraded dependency | Name the unavailable outcome without claiming the provider effect failed |
| Partial batch | Per-item truth, resumable/recoverable boundary and no false whole-batch success |
| Fatal/recovery | Preserve evidence, offer a safe restart/support path and avoid destructive retry |

A transient snackbar or color/icon alone is never the only record of a material
state. “Saved” means server committed. “Saved on this device” or “Waiting to
sync” describes local intent and must include its loss/revocation boundary.

`UX-STATE-AC-001` — State-transition tests independently force each applicable
state, including process restart and assistive technology, and assert that
local, provider-accepted, committed, delivered and read outcomes are never
collapsed.

## 4. Native attendance journey

Attendance is the first high-frequency native reference journey, subject to the
pilot owner selecting supported session kinds, statuses, correction/notice
policy and any bulk affordance.

1. The assigned actor chooses an exact tenant, leaf school, cohort/assignment,
   school-local date and configured session identity.
2. The app shows the last authorized roster/policy version and starts every
   learner `UNMARKED`. It never silently writes “present.”
3. Each status is available through a labelled tap/control and keyboard or
   assistive alternative. Long-press and swipe may be accelerators only.
4. A bulk-present action, if approved, is deliberate, clearly announced,
   reversible before commit and followed by review of exceptions and roster
   drift. It never assigns a default grade or non-attendance fact.
5. Online commit requires a complete reviewed aggregate, distinct stable
   `intent_id`, `catalogue_operation_id`, bound idempotency key and current
   authority. Offline “Save on this device” creates only a local intent; it is
   never called a commit or server success. Authority is rechecked when the
   intent is dispatched and reconciled.
6. Reconnect revalidates assignment, session, roster and policy. Added/removed
   learners or an intervening server version produces explicit review/conflict.
7. A correction is an authorized, reasoned, append-only superseding version;
   a timed UI undo never rewrites an already committed academic record.

More than one approved session may exist on the same cohort/date. The domain
aggregate key includes tenant, leaf school, cohort/assignment, local date,
configured session and any specified domain discriminator; it is not a
one-roll-call-per-day shortcut. Roster/policy/base versions are concurrency
inputs. `intent_id` identifies one attempted mutation of that same aggregate
and therefore cannot manufacture another roll call or evade a conflict.

`UX-ATTENDANCE-AC-001` — Tests cover unmarked initialization, deliberate bulk
action, every enabled status, same-day independent sessions, changed roster,
process restart, offline replay, concurrent online edit, duplicate/lost reply,
correction, revocation, screen reader, large text and adverse-device/network
behavior without a missing or fabricated mark.

## 5. Capability-driven dashboards and navigation

Dashboard cards and navigation are projections of current capability and
release state. Example outcomes such as grades, fees, provider payment,
messages, materials, health, transport or approvals appear only when their
atomic operation is approved and currently discoverable for the principal and
profile.

A card states the authoritative scope and freshness needed to interpret it.
Financial values preserve currency and completeness. A provider-specific label
such as M-Pesa is shown only for the selected provider operation; a generic
profile does not display it. Grades are never shown before publication.
Notification previews omit sensitive grades, debt, health, safeguarding and
disciplinary details unless an explicit legal/threat decision permits the exact
preview.

`UX-NAV-AC-001` — Runtime and deep-link tests prove that disabled, revoked,
wrong-tenant, wrong-school, wrong-relationship and stale-capability operations
are absent or safely denied; browser/native navigation never substitutes for
the NestJS authorization decision.

## 6. Offline and synchronization experience

Offline support is specified per journey and surface, not as “the whole app
works offline.”

- Native uses the typed operation/custody model in
  `NATIVE_APP_ARCHITECTURE.md` and `API-SYNC-001..006`.
- PWA is supplemental. Only an allowlisted, profile-approved resource/data set
  may use Service Worker or IndexedDB storage.
- A Service Worker never generically queues writes, caches authenticated HTML or
  private signed/proxied file URLs, or replays a provider effect.
- Connectivity APIs are hints. A successful authenticated exchange with the
  required authority/dependency is reachability evidence.
- Queue detail exposes safe context, operation age, dependencies and classified
  outcome without leaking data to another principal.
- Logout, tenant/school switch, relationship/role revocation, retention expiry
  and device compromise follow the approved warn/lock/quarantine/purge/recovery
  policy. Clearing unsynced intent without that policy is forbidden.
- Payment/provider operations may retain a draft or indeterminate reconciliation
  identity; offline state never claims settlement.

`UX-OFFLINE-AC-001` — Representative-device tests cover first-run offline,
long disconnect, restart, capacity pressure, corrupted/migrated storage,
metering, reordered/duplicate work, revocation, custody change, conflict,
indeterminate provider state and authorized recovery.

## 7. Accessibility and inclusive interaction

WCAG 2.2 AA is the minimum for web. Native journeys require equivalent
testable semantics and platform behavior. A stronger target is profile policy,
not an implied whole-product claim.

- Interactive targets are at least 48×48 dp/CSS px unless the applicable
  criterion permits and evidence supports an exception.
- Text scales/reflows without clipped actions or hidden status. Zoom, dynamic
  type, keyboard, switch input and portrait constraints are tested as applicable.
- Focus order follows meaning; focus is restored after dialogs/navigation and
  moves to actionable errors when appropriate.
- Controls expose programmatic name, role, value, state, errors and live
  announcements. Color, emoji, shape or motion is never the sole signal.
- Gesture, hover, drag, long-press, swipe and time-limited actions always have a
  visible, labelled, non-timed alternative.
- Loading feedback respects reduced motion; shimmer is optional and must not
  create flicker, seizure or screen-reader noise.
- Fonts are selected and bundled per enabled script after glyph, shaping,
  fallback, download size and low-end rendering tests. “Inter supports Africa”
  is not a conformance argument.
- RTL affects layout, focus/traversal, icons, tables, charts, mixed-direction
  identifiers and numeric/money content—not only text alignment.
- TalkBack and VoiceOver exercise every enabled critical native journey; browser
  screen-reader/keyboard combinations are selected from profile evidence.

`UX-A11Y-AC-001` — Automated rules plus manual assistive-technology tests on
the exact artifact cover all states and themes. A token contrast table or one
happy-path screen is insufficient.

## 8. Localization and African-context validation

The architecture supports the candidate language catalogue, but the release
profile names the enabled locales and translation owner. Each enabled locale
has reviewed translations, plural/gender/message formatting, fallback and
version provenance. User-entered names, scripts, addresses and phone numbers
are not forced into Western field shapes.

School-local dates use the configured IANA timezone and calendar semantics.
Money always includes currency and exact formatting; untranslated provider
status is mapped to a reviewed, non-fabricated user state. Low-literacy,
feature-phone/assisted-channel and shared-device needs are validated for the
selected cohort rather than inferred.

`UX-LOCALE-AC-001` — Long-name, multi-script, RTL, locale-number, timezone/DST,
calendar, currency and missing-translation fixtures pass on every enabled
surface and do not corrupt identity or authoritative data.

## 9. Performance, data and device budgets

No fixed 30-second task time, 3-second launch, 300 ms transition, 5/20 MB monthly
data budget, image dimension, cache TTL or class-size limit is approved by this
draft. For each critical journey the release profile records:

- representative device/OS, storage pressure, network loss/latency/bandwidth,
  battery and metering conditions;
- start/end points and warm/cold/cache states;
- percentile task time, user error, crash, frame, memory, battery and transferred
  byte thresholds;
- sample/method, raw trace, accessibility mode and owner; and
- abort threshold, production signal and recovery action.

Optimization cannot remove required confirmation, hide state, weaken image/text
legibility or use stale protected data.

`UX-BUDGET-AC-001` — The exact production-mode artifact meets every approved
profile threshold on the representative matrix, and a threshold mutation or
regression fixture makes the gate fail.

## 10. Design handoff and change control

Before coding a new or materially changed enabled journey, retain:

- evidence-backed actor/outcome/problem statement and stable requirement/AC IDs;
- capability/profile applicability and surface decision;
- wireframe or prototype for every state in section 3;
- component and content inventory, navigation/back/deep-link behavior;
- offline/sync/provider state machine and irreversible-action confirmation;
- accessibility annotations, locale/script variants and privacy-safe telemetry;
- usability/adverse-condition protocol, acceptance thresholds and findings; and
- recovery, rollout and post-release signal ownership.

A Markdown specification may be the visual artifact when no product designer is
available, but it does not waive representative user/accessibility review.
Discoveries that invalidate the requirement return to specification before code
or tests are changed.

`BP-UX-AC-001` — Each enabled screen’s exact design/state specification and
retained evidence map to the approved requirement, operation, acceptance case,
production signal and recovery control. Missing evidence keeps the screen
unreleased.

## 11. Owner-gated decisions

The product owner or named competent owner must approve, for the exact profile:

- target actors/cohort, representative devices/networks and measurable outcome;
- attendance sessions/statuses, bulk behavior and correction/notice policy;
- enabled locales/scripts and translation ownership;
- enabled dashboard/navigation operations and provider-specific language;
- offline custody, unsynced-intent/logout and physical-device-loss policy;
- accessibility target above AA and justified platform/test matrix;
- performance/data/battery/usability thresholds; and
- any sensitive preview, analytics event or irreversible export/share behavior.

Until a decision exists, the affected item is `PENDING`, not `N/A`, and is
absent from release scope.
