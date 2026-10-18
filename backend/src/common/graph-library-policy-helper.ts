/**
 * BPA-LIBRARY D2 — the nonactivating, versioned policy-input and target-contract
 * boundary for library custody, loans, losses, fines and appeals.
 *
 * Everything here is a pure decision: no I/O, no clock, no tenant, secret or
 * provider value. The library module (D3) performs the database work around
 * these decisions with explicit tenant and school predicates. Nothing in this
 * file enables an operation — every entry of LIBRARY_OPERATIONS is admitted only
 * when an approved release profile names it (BP-RELEASE-AC-001), and no school
 * policy value (fine cap, appeal window, late-appeal rule, hold length, loan
 * period) has a default here: a missing value refuses, it is never invented
 * (LB-07, convention 14).
 *
 * justified: `amountMinor` is an exact INTEGER count of minor currency units
 * (FR-009, SC-005: "minor units, one currency per amount"), never a float and
 * never arithmetic on a decimal fraction; the storage column is an integer.
 *
 * This file is the single import surface; the decisions live in the concern
 * files below and every export is unchanged.
 */
export * from './graph-library-policy-contract-helper';
export * from './graph-library-policy-catalogue-helper';
export * from './graph-library-policy-custody-helper';
export * from './graph-library-policy-availability-helper';
export * from './graph-library-policy-lending-helper';
export * from './graph-library-policy-loss-helper';
export * from './graph-library-policy-fines-helper';
export * from './graph-library-policy-appeals-helper';
