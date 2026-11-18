/**
 * Feature 41 FR-009 / FR-010: which atomic catalogue operation a navigation
 * entry opens.
 *
 * DENY BY DEFAULT. A navigation entry is shown only when it is bound to an
 * operation id AND that id is in the caller's admitted projection. An unbound
 * entry is absent. Neither feature 41 nor BLUEPRINT.md names catalogue
 * operation ids for portal routes, and the ADR-007 operation catalogue is not
 * accepted, so this registry ships EMPTY: no portal entry is admitted until
 * the signed release profile publishes operation ids and each binding is
 * added here (or carried on the item as `operationId`) from that catalogue.
 * Do not fill it from route classification rows, generated types, component
 * names or role labels: none of those is authority (FR-009).
 */

/** href -> catalogue operation id. Empty until the release catalogue exists. */
export const NAV_OPERATION_BINDINGS: Readonly<Record<string, string>> = Object.freeze({});
