export * from './types-vc';
export * from './dashboards';
export * from './research-supervision';
export * from './research-supervision-read';
export * from './research-examination';
// Both research modules define an identical newResearchIntentId; the explicit
// re-export resolves the star-export ambiguity.
export { newResearchIntentId } from './research-supervision';
