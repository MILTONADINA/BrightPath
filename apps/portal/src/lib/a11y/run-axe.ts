import { configureAxe } from 'jest-axe';

/** Axe runner for colocated component tests. No analytics and no network. */
export const runAxe = configureAxe({ rules: {} });
