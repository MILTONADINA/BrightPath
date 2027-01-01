import { useState } from 'react';
import { EvidenceRecords } from './EvidenceRecords';
import { RecordEvidenceForm } from './RecordEvidenceForm';
import type { EvidenceRecord } from './release-evidence-api';

/** The records and the form; choosing a correction starts the form afresh. */
export function EvidenceWorkbench({ online }: { online: boolean }) {
  const [target, setTarget] = useState<EvidenceRecord | null>(null);
  return (
    <>
      <RecordEvidenceForm key={target?.id ?? 'new'} online={online} target={target} onDone={() => setTarget(null)} />
      <EvidenceRecords onCorrect={setTarget} />
    </>
  );
}
