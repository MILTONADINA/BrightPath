/**
 * Feature 17 employment records: the way in to one person's record. The person
 * is picked from GET /hr/employment-choices, which answers only the schools the
 * caller's stored grant covers; the record then opens in the employment tabs.
 * Online-only (FR-006): nothing is persisted.
 */
import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { DashboardLayout } from '@/components/DashboardLayout';
import { EmploymentTabsContainer } from '@/components/staff/employment/EmploymentTabsContainer';
import { classifyEmploymentError } from '@/components/staff/employment/employmentErrors';
import { recordOf } from '@/components/staff/employment/recordOf';
import { useEmploymentGrants } from '@/components/staff/employment/useEmploymentGrants';
import {
  EmploymentDenied,
  EmploymentDisabled,
  EmploymentEmpty,
  EmploymentErrorAlert,
  EmploymentLoading,
} from '@/components/staff/employment/EmploymentStatePanels';
import { listEmploymentChoices } from '@/lib/api/hr-employment-choices';

export default function EmploymentRecordsPage() {
  const grants = useEmploymentGrants();
  const [staffId, setStaffId] = useState('');
  const choices = useInfiniteQuery({
    queryKey: ['hr-employment-choices'],
    queryFn: ({ pageParam }) => listEmploymentChoices(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.next_cursor ?? undefined,
    retry: false,
    gcTime: 0,
  });
  const people = choices.data?.pages.flatMap((page) => page.data) ?? [];
  const person = people.find((p) => p.staff_id === staffId);
  const error = choices.isError ? classifyEmploymentError(choices.error) : null;

  return (
    <DashboardLayout>
      <Box sx={{ display: 'grid', gap: 2 }}>
        <Typography variant="h4" component="h1">Employment records</Typography>
        {error?.kind === 'disabled' ? (
          <EmploymentDisabled what="Employment records" />
        ) : error?.kind === 'denied' ? (
          <EmploymentDenied />
        ) : error ? (
          <EmploymentErrorAlert error={{ ...error, message: 'Could not load. Try again.' }} onRetry={() => void choices.refetch()} />
        ) : choices.isPending ? (
          <EmploymentLoading label="Loading staff…" />
        ) : people.length === 0 ? (
          <EmploymentEmpty>No staff records at your school yet. Add a staff member first.</EmploymentEmpty>
        ) : (
          <>
            <TextField select label="Staff member" value={staffId} onChange={(e) => setStaffId(e.target.value)}>
              {people.map((p) => (
                <MenuItem key={p.staff_id} value={p.staff_id}>
                  {p.display_name} ({p.school_name})
                </MenuItem>
              ))}
            </TextField>
            {choices.hasNextPage && (
              <Box>
                <Button onClick={() => void choices.fetchNextPage()} disabled={choices.isFetchingNextPage} sx={{ minHeight: 48 }}>
                  Load more staff
                </Button>
              </Box>
            )}
            {person && (
              <EmploymentTabsContainer
                key={person.staff_id}
                staffId={person.staff_id}
                userId=""
                organizationId={person.organization_id}
                personName={person.display_name}
                schoolName={person.school_name}
                heldPartitions={grants.readable}
                writablePartitions={grants.writable}
                canLink={grants.canLink}
                // A record without a start date is one this person may not read.
                canRead={grants.canRead && (!person.employment || person.employment.effective_from !== null)}
                initialRecord={recordOf(person)}
                onChanged={() => void choices.refetch()}
              />
            )}
          </>
        )}
      </Box>
    </DashboardLayout>
  );
}
