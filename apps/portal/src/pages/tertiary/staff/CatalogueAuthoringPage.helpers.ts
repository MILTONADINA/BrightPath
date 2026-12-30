import type { CatalogueManifestItem } from '@/lib/api/tertiary-staff';
import { type AuthoredDraft } from './ProgrammeDraftForm';

export function withAuthoredDraft(items: CatalogueManifestItem[], draft: AuthoredDraft): CatalogueManifestItem[] {
  const next: CatalogueManifestItem = { kind: draft.kind, id: draft.key, reviewed: false, depends_on: draft.dependsOn };
  const index = items.findIndex((i) => i.kind === draft.kind && i.id === draft.key);
  if (index === -1) return [...items, next];
  return items.map((item, i) => (i === index ? next : item));
}
