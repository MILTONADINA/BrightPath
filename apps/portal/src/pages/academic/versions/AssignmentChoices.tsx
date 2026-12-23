/**
 * Who and which cohort a teaching assignment names, chosen from the server's
 * lists (FR-001.a). No id is typed. Each list is asked for only while the
 * capability its route needs is admitted.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import { useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { fetchCohortChoices, fetchStaffChoices, SETUP_PAGE, type StaffChoice } from '@/lib/api/academic-setup';
import { academicFailure } from '@/lib/api/academic-versions';
import { AcademicFailureNotice } from './AcademicVersionStates';
import { SignedInOnly } from './SignedInOnly';

interface Props {
  value: string;
  onChange: (id: string) => void;
  online: boolean;
  disabled?: boolean;
  label?: string;
}

const staffName = (choice: StaffChoice) => choice.display_name ?? 'Name not recorded';

export function StaffChoiceField(props: Props) {
  return (
    <SignedInOnly>
      <AdmittedStaffChoice {...props} />
    </SignedInOnly>
  );
}

function AdmittedStaffChoice({ value, onChange, online, disabled, label = 'Staff member' }: Props) {
  const admitted = useIsOperationAdmitted('BP-ACADEMIC-ASSIGNMENT-001');
  // The list can be long: the server searches by name.
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<StaffChoice | null>(null);
  const staff = useQuery({
    queryKey: ['academic-staff-choices', search],
    enabled: admitted && online,
    queryFn: () => fetchStaffChoices(search),
    retry: false,
  });
  if (!admitted)
    return <Alert severity="info" role="note">Choosing a staff member needs the teaching assignment permission.</Alert>;
  return (
    <Box>
      {staff.isError && <AcademicFailureNotice failure={academicFailure(staff.error)} />}
      <Autocomplete
        options={staff.data?.data ?? []}
        value={picked?.id === value ? picked : null}
        disabled={disabled}
        filterOptions={(options) => options}
        getOptionLabel={staffName}
        isOptionEqualToValue={(a, b) => a.id === b.id}
        onInputChange={(_event, text, reason) => {
          if (reason === 'input') setSearch(text.trim());
          if (reason === 'clear') setSearch('');
        }}
        onChange={(_event, choice) => {
          setPicked(choice);
          onChange(choice?.id ?? '');
        }}
        renderInput={(params) => <TextField {...params} label={label} />}
      />
      {staff.data?.meta.hasMore && (
        <Typography variant="body2" role="status">
          More than {SETUP_PAGE} staff match. Type more of the name.
        </Typography>
      )}
    </Box>
  );
}

export function CohortChoiceField(props: Props) {
  return (
    <SignedInOnly>
      <AdmittedCohortChoice {...props} />
    </SignedInOnly>
  );
}

function AdmittedCohortChoice({ value, onChange, online, disabled, label = 'Published cohort version' }: Props) {
  const admitted = useIsOperationAdmitted('BP-ACADEMIC-COHORT-001');
  const cohorts = useQuery({
    queryKey: ['academic-cohort-choices'],
    enabled: admitted && online,
    queryFn: fetchCohortChoices,
    retry: false,
  });
  if (!admitted) return <Alert severity="info" role="note">Choosing a cohort needs the cohort permission.</Alert>;
  const rows = (cohorts.data?.data ?? []).filter((c) => c.status === 'published');
  return (
    <Box>
      {cohorts.isError && <AcademicFailureNotice failure={academicFailure(cohorts.error)} />}
      <Autocomplete
        options={rows}
        value={rows.find((c) => c.id === value) ?? null}
        disabled={disabled}
        getOptionLabel={(c) => `${c.name} (${c.level_code}, version ${c.version_no})`}
        isOptionEqualToValue={(a, b) => a.id === b.id}
        onChange={(_event, choice) => onChange(choice?.id ?? '')}
        renderInput={(params) => <TextField {...params} label={label} />}
      />
      {cohorts.data?.meta.hasMore && (
        <Typography variant="body2" role="status">
          Showing the first {SETUP_PAGE} cohorts.
        </Typography>
      )}
    </Box>
  );
}
