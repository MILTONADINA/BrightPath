import { writeOutcomeUnknown } from './degradedRules';
import { useContentIntent } from './useContentIntent';
import {
  localePolicyErrorKind, newLocalePolicyIntentId,
  supersedeLevelStructure, supersedeSubject,
  type LocalePolicyLevelStructure, type LocalePolicySubject, type LocalePolicyVariant,
} from '@/lib/api/locale-policy';
import { VersionTransitionAction } from '@/pages/academic/versions/VersionTransitionAction';
import { dateValue, requiredValue, uuidValue, withLocalValidation } from '@/pages/academic/versions/academic-transition-helpers';

function failure(error: unknown) {
  const unknown = writeOutcomeUnknown(error);
  return {
    unknown,
    message: unknown ? 'We could not confirm the new version. Check again with the same entries and intent.'
      : localePolicyErrorKind(error) === 'conflict'
        ? 'This version changed since you reviewed it. Your draft is kept. Reload to review the current version before trying again.'
        : 'The new version was refused. Check your permission, release availability and entries. Your draft is kept.',
  };
}

/** An unknown outcome is followed by the screen's read of what is true (FR-006). */
const reportingUnknown = (onUnknown?: () => void) => (error: unknown) => {
  const outcome = failure(error);
  if (outcome.unknown) onUnknown?.();
  return outcome;
};

interface CommonProps { organizationId: string; online: boolean; variants: VariantChoice[]; onUnknown?: () => void; onConfirmed?: (row: { version_no: number }) => void }
type VariantChoice = Pick<LocalePolicyVariant, 'id' | 'name' | 'version'>;
const variantField = (value: string, variants: VariantChoice[]) => ({
  name: 'schema_variant_id', label: 'New adopted variant', value,
  options: variants.map((v) => ({ value: v.id, label: `${v.name} (version ${v.version})` })),
});

export function LevelSupersedeAction({ row, organizationId, online, variants, onUnknown, onConfirmed }:
  CommonProps & { row: LocalePolicyLevelStructure }) {
  return <VersionTransitionAction operation="BP-ACADEMIC-LEVEL-001" label="Supersede level structure"
    online={online} baseVersion={row.version_no} newIntent={newLocalePolicyIntentId} failure={reportingUnknown(onUnknown)} onConfirmed={onConfirmed}
    fields={[
      // A version no longer in force is not offered, so it is not preselected either.
      variantField(variants.some((v) => v.id === row.schema_variant_id) ? row.schema_variant_id : '', variants),
      { name: 'effective_from', label: 'New effective from (YYYY-MM-DD)', value: '' },
      { name: 'levels', label: 'New levels, one per line as CODE, Name', multiline: true,
        value: row.levels.map((l) => `${l.code}, ${l.name}`).join('\n') },
    ]}
    save={(values, intent) => withLocalValidation(() => {
      const levels = requiredValue(values, 'levels', 13000).split('\n').map((line) => line.trim()).filter(Boolean)
        .map((line, index) => {
          const [code, ...name] = line.split(',');
          return { code: code.trim(), name: name.join(',').trim(), ordinal: index + 1 };
        });
      if (levels.length === 0 || levels.length > 100 || levels.some((l) => !l.code || l.code.length > 20 || !l.name || l.name.length > 100)) {
        throw new Error('Enter 1–100 levels as CODE (up to 20 characters), Name (up to 100 characters).');
      }
      return { intent_id: intent, base_version_no: row.version_no,
        schema_variant_id: uuidValue(values, 'schema_variant_id'), effective_from: dateValue(values, 'effective_from'), levels };
    }, (body) => supersedeLevelStructure(organizationId, row.id, body))} />;
}

export function SubjectSupersedeAction({ row, organizationId, online, variants, onUnknown, onConfirmed }:
  CommonProps & { row: LocalePolicySubject }) {
  // One intent id for one content and school (LC-009a), not one per keystroke.
  const intentFor = useContentIntent();
  return <VersionTransitionAction operation="BP-ACADEMIC-SUBJECT-001" label={`Supersede subject ${row.code}`}
    online={online} baseVersion={row.version_no} newIntent={newLocalePolicyIntentId} failure={reportingUnknown(onUnknown)} onConfirmed={onConfirmed}
    fields={[
      { name: 'name', label: 'New subject name', value: row.name },
      { name: 'curriculum_version', label: 'New curriculum version', value: row.curriculum_version },
      variantField(row.schema_variant_id, variants),
      { name: 'effective_from', label: 'New effective from (YYYY-MM-DD)', value: '' },
    ]}
    save={(values) => withLocalValidation(() => {
      const content = {
        base_version_no: row.version_no, name: requiredValue(values, 'name'),
        curriculum_version: requiredValue(values, 'curriculum_version', 50),
        schema_variant_id: uuidValue(values, 'schema_variant_id'), effective_from: dateValue(values, 'effective_from'),
      };
      return { intent_id: intentFor([organizationId, row.id, content]), ...content };
    }, (body) => supersedeSubject(organizationId, row.id, body))} />;
}
