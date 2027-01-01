/** J161 (feature 91 FR-022): grant or withdraw an assessor qualification. */
import { useQuery } from '@tanstack/react-query';
import { Alert, Button } from '@mui/material';
import { fetchAllStaff, type Staff } from '@/lib/api/staff/crud';
import { listRequests, QUALIFICATION_OPERATIONS } from './api';
import { PROVENANCE_FIELDS, provenance, until } from './fields';
import { RequestSection, type RequestKind } from './RequestSection';

const staffName = (staff: Staff) =>
  [staff.profiles?.full_name, staff.staff_number].filter(Boolean).join(' · ') || staff.id;

export function AssessorQualificationTab({
  schoolId,
  personId,
}: {
  schoolId: string;
  personId: string;
}) {
  const staff = useQuery({
    queryKey: ['tvet-governed-staff', schoolId],
    queryFn: () => fetchAllStaff(),
    retry: false,
  });
  // The withdraw picker: qualifications this school approved as grants.
  const granted = useQuery({
    queryKey: ['tvet-governed', QUALIFICATION_OPERATIONS.list.path, schoolId, 'granted'],
    queryFn: () => listRequests(QUALIFICATION_OPERATIONS, schoolId, false),
    retry: false,
    gcTime: 0,
  });
  const names = new Map((staff.data ?? []).map((row) => [row.id, staffName(row)]));
  const kinds: RequestKind[] = [
    {
      label: 'Draft a qualification',
      fields: [
        {
          name: 'staff_id',
          label: 'Assessor',
          type: 'select',
          options: [...names].map(([value, label]) => ({ value, label })),
        },
        { name: 'unit_key', label: 'Unit key', optional: true, helper: 'Or a rule version.' },
        { name: 'rule_version_id', label: 'Rule version id', optional: true },
        { name: 'external', label: 'External assessor', type: 'check' },
        until,
        ...PROVENANCE_FIELDS,
      ],
      body: (values) => ({
        action: 'grant',
        staff_id: values.staff_id,
        unit_key: values.unit_key || undefined,
        rule_version_id: values.rule_version_id || undefined,
        external: values.external === 'true',
        ...provenance(values),
      }),
    },
    {
      label: 'Draft a withdrawal',
      fields: [
        {
          name: 'qualification_id',
          label: 'Qualification to withdraw',
          type: 'select',
          options: (granted.data?.data ?? [])
            .filter((row) => row.decision === 'approve' && row.payload.action === 'grant')
            .map((row) => ({
              value: row.id,
              label: [
                names.get(String(row.payload.staffId)) ?? String(row.payload.staffId),
                row.payload.unitKey ?? row.payload.ruleVersionId,
              ].join(' · '),
            })),
        },
        ...PROVENANCE_FIELDS,
      ],
      body: (values) => ({
        action: 'withdraw',
        qualification_id: values.qualification_id,
        ...provenance(values),
      }),
    },
  ];
  return (
    <RequestSection
      operations={QUALIFICATION_OPERATIONS}
      schoolId={schoolId}
      personId={personId}
      kinds={kinds}
    >
      {[
        { read: staff, message: 'Could not load the staff list. Try again.' },
        { read: granted, message: 'Could not load the qualifications to withdraw. Try again.' },
      ].map(
        ({ read, message }) =>
          read.isError && (
            <Alert
              key={message}
              severity="error"
              role="alert"
              action={<Button onClick={() => void read.refetch()}>Try again</Button>}
            >
              {message}
            </Alert>
          )
      )}
    </RequestSection>
  );
}
