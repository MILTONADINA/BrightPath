/** FR-019.b: the structure list's way into the replacement act. */
import { useState } from "react";
import Button from "@mui/material/Button";
import type { FeeStructure } from "@/hooks/useFees";
import { FeeReplacementDialog } from "./collection/FeeReplacementDialog";
import { ReplacesSelect } from "./collection/ReplacesSelect";
import { useReplacementTargets } from "./collection/replacement-targets";
import { useFeeSession } from "./collection/use-fee-choices";

/** "This fee replaces…" on the new-structure form, for a one-school user. */
export function NewFeeReplaces({ year, category, value, onChange }: {
  year: string;
  category: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const school = useFeeSession().single;
  const targets = useReplacementTargets(school, year);
  if (!school) return null;
  return <ReplacesSelect targets={targets} category={category} value={value} onChange={onChange} />;
}

/** A tenant-wide structure has no school to record it under. */
export function RecordReplacement({ fee, onRecorded }: { fee: FeeStructure; onRecorded?: () => void }) {
  const [open, setOpen] = useState(false);
  if (!fee.organization_id) return null;
  return (
    <>
      <Button size="small" onClick={() => setOpen(true)} aria-label={`Replaces: ${fee.name}`}>
        Replaces…
      </Button>
      {open && (
        <FeeReplacementDialog
          title={fee.name}
          start={{
            school: fee.organization_id,
            year: fee.academic_year_id,
            fee: { kind: "structure", id: fee.id },
          }}
          onClose={(saved) => {
            setOpen(false);
            if (saved) onRecorded?.();
          }}
        />
      )}
    </>
  );
}
