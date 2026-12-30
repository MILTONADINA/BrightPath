/**
 * The calendar version a cohort runs in, chosen as academic year then published
 * version (FR-005.b). No id is typed. The lists need the school calendar
 * capability.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { useQuery } from '@tanstack/react-query';
import { useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { academicFailure, fetchCalendarVersions, type CalendarVersion } from '@/lib/api/academic-versions';
import { AcademicFailureNotice } from './AcademicVersionStates';
import { AcademicYearChoice } from './AcademicYearChoice';
import { SignedInOnly } from './SignedInOnly';

interface Props {
  value: string;
  onChange: (calendarVersionId: string) => void;
  online: boolean;
  disabled?: boolean;
  /** The label of the version select; the superseding form names it "new". */
  label?: string;
}

function calendarVersionLabel(version: CalendarVersion): string {
  const first = version.terms[0];
  const last = version.terms[version.terms.length - 1];
  return first && last
    ? `Version ${version.version_no}, ${first.starts_on} to ${last.ends_on}`
    : `Version ${version.version_no}`;
}

export function CalendarVersionChoice(props: Props) {
  const [yearId, setYearId] = useState('');
  return (
    <Box>
      <AcademicYearChoice
        value={yearId}
        online={props.online}
        onChange={(next) => {
          setYearId(next);
          props.onChange('');
        }}
      />
      <SignedInOnly>
        <PublishedVersionSelect {...props} yearId={yearId} />
      </SignedInOnly>
    </Box>
  );
}

function PublishedVersionSelect(props: Props & { yearId: string }) {
  const { value, onChange, online, yearId, disabled, label = 'Published calendar version' } = props;
  const admitted = useIsOperationAdmitted('BP-ACADEMIC-CALENDAR-001');
  const versions = useQuery({
    queryKey: ['academic-calendar-versions', yearId],
    enabled: admitted && online && yearId !== '',
    queryFn: () => fetchCalendarVersions(yearId),
    retry: false,
  });
  if (!admitted) return null;
  const published = (versions.data?.data ?? []).filter((v) => v.status === 'published');
  return (
    <Box>
      {versions.isError && <AcademicFailureNotice failure={academicFailure(versions.error)} />}
      <TextField
        select
        fullWidth
        label={label}
        value={published.some((v) => v.id === value) ? value : ''}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled || yearId === ''}
        helperText={
          versions.isSuccess && published.length === 0
            ? 'This year has no published calendar. Publish one on the calendar screen.'
            : undefined
        }
      >
        {published.map((v) => (
          <MenuItem key={v.id} value={v.id}>
            {calendarVersionLabel(v)}
          </MenuItem>
        ))}
      </TextField>
    </Box>
  );
}
