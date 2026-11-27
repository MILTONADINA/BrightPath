/**
 * jest-axe v9 ships no declaration files and @types/jest-axe is not a portal
 * dependency, so the module is declared untyped. The typed surface axe-core
 * exposes is not available here; a narrower hand-written stub was tried and
 * rejected because the a11y specs' local result types (AxeViolation) do not
 * match it, which produced errors in every a11y spec.
 */
declare module 'jest-axe';
