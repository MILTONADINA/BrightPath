/**
 * PAYER-TEXT-7: from a learner's statement to recording a payment for that
 * learner. Shown only when the record screen's binding admits the person
 * (presentation only; the server re-checks).
 */
import Button from '@mui/material/Button';
import { Link as RouterLink } from 'react-router-dom';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import { useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';

const RECORD = '/finance/adjustments/settlements/new';

export function RecordPaymentLink({ studentId }: { studentId: string }) {
  const mayRecord = useIsOperationAdmitted(NAV_OPERATION_BINDINGS['/finance/adjustments/settlements/new']);
  if (!mayRecord) return null;
  return (
    <Button component={RouterLink} to={RECORD} state={{ studentId }} variant="outlined" sx={{ minHeight: 48 }}>
      Record a payment
    </Button>
  );
}
