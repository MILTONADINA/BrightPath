import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Box, Button, Card, CardActionArea, CardContent, Stack, TextField, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import FilterListIcon from '@mui/icons-material/FilterList';
import {
  ALUMNI_JOBS_DEFAULT_LIMIT,
  listAlumniJobs,
  type AlumniJobListing,
} from '@/lib/api/alumni-jobs';
import { classifyAlumniJobsError, type AlumniJobsError } from './jobs-errors';
import { JobsErrorAlert, JobsStateView, JOBS_TARGET_SX } from './JobsStateView';
import { formatJobsDate } from './jobs-format';

/**
 * US-47.1 / FR-001 discovery: keyset pages of 25 (server max 100) of the
 * moderated postings in the server-derived audience. The graduation-year
 * filter only narrows the list; it grants no access and its result states
 * nothing about qualification, safety or hiring (FR-002).
 */

interface Props {
  online: boolean;
  timeZone?: string | null;
  onOpen: (job: AlumniJobListing) => void;
  /** The operation is not admitted: the whole Jobs panel becomes absent. */
  onAbsent?: () => void;
}

function parseYear(text: string): number | null | 'invalid' {
  const value = text.trim();
  if (value === '') return null;
  if (!/^\d{4}$/.test(value)) return 'invalid';
  const year = Number(value);
  return year >= 1900 && year <= 2200 ? year : 'invalid';
}

export function JobsDiscoveryList({ online, timeZone, onOpen, onAbsent }: Props) {
  const [items, setItems] = useState<AlumniJobListing[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<AlumniJobsError | null>(null);
  const [moreError, setMoreError] = useState<AlumniJobsError | null>(null);
  const [yearText, setYearText] = useState('');
  const [year, setYear] = useState<number | null>(null);
  const request = useRef(0);
  const absentRef = useRef(onAbsent);
  absentRef.current = onAbsent;

  const loadFirst = useCallback(async (filterYear: number | null) => {
    const ticket = ++request.current;
    setLoading(true);
    setError(null);
    setMoreError(null);
    try {
      const page = await listAlumniJobs({ limit: ALUMNI_JOBS_DEFAULT_LIMIT, graduation_year: filterYear });
      if (ticket !== request.current) return;
      setItems(page.items);
      setCursor(page.next_cursor);
    } catch (caught) {
      if (ticket !== request.current) return;
      setItems([]);
      setCursor(null);
      const classified = classifyAlumniJobsError(caught);
      setError(classified);
      if (classified.kind === 'absent') absentRef.current?.();
    } finally {
      if (ticket === request.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (online) void loadFirst(year);
  }, [online, year, loadFirst]);

  const loadMore = async () => {
    if (!cursor || loadingMore) return;
    const ticket = request.current;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const page = await listAlumniJobs({ cursor, limit: ALUMNI_JOBS_DEFAULT_LIMIT, graduation_year: year });
      if (ticket !== request.current) return;
      setItems((prev) => [...prev, ...page.items]);
      setCursor(page.next_cursor);
    } catch (caught) {
      setMoreError(classifyAlumniJobsError(caught));
    } finally {
      setLoadingMore(false);
    }
  };

  const parsed = parseYear(yearText);
  const applyFilter = (event: FormEvent) => {
    event.preventDefault();
    if (parsed === 'invalid') return;
    setYear(parsed);
  };

  if (error?.kind === 'absent') return <JobsStateView state={{ kind: 'absent' }} />;

  let body;
  if (!online) body = <JobsStateView state={{ kind: 'offline' }} />;
  else if (loading) body = <JobsStateView state={{ kind: 'loading', label: 'Loading jobs' }} />;
  else if (error) body = <JobsStateView state={{ kind: 'error', error, onRetry: () => void loadFirst(year) }} />;
  else if (items.length === 0) body = <JobsStateView state={{ kind: 'empty', message: 'No job postings to show.' }} />;
  else {
    body = (
      <Stack spacing={1.5} component="ul" sx={{ listStyle: 'none', p: 0, m: 0 }} aria-label="Job postings">
        {items.map((job) => (
          <Card key={job.id} variant="outlined" component="li">
            <CardActionArea onClick={() => onOpen(job)} sx={{ minHeight: 48 }}>
              <CardContent>
                <Typography variant="subtitle1" component="h3">{job.title}</Typography>
                <Typography variant="body2">{job.company}</Typography>
                <Typography variant="caption">Open until {formatJobsDate(job.expires_at, timeZone)}</Typography>
              </CardContent>
            </CardActionArea>
          </Card>
        ))}
      </Stack>
    );
  }

  return (
    <Box component="section" aria-labelledby="alumni-jobs-list-heading">
      <Typography id="alumni-jobs-list-heading" variant="h6" component="h2" gutterBottom>
        Job postings
      </Typography>
      <Box component="form" noValidate onSubmit={applyFilter} role="search"
        sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', mb: 2, flexWrap: 'wrap' }}>
        <TextField
          label="Graduation year"
          value={yearText}
          onChange={(e) => setYearText(e.target.value)}
          error={parsed === 'invalid'}
          helperText={parsed === 'invalid' ? 'Enter a four-digit year.' : 'Narrows the list only.'}
          inputProps={{ inputMode: 'numeric', maxLength: 4 }}
          size="medium"
        />
        <Button type="submit" variant="outlined" startIcon={<FilterListIcon />} disabled={!online || parsed === 'invalid'}
          sx={{ ...JOBS_TARGET_SX, mt: 0.5 }}>
          Filter list
        </Button>
      </Box>
      {body}
      {moreError ? <Box sx={{ mt: 2 }}><JobsErrorAlert error={moreError} onRetry={() => void loadMore()} /></Box> : null}
      {online && !loading && !error && cursor ? (
        <Button onClick={() => void loadMore()} disabled={loadingMore} startIcon={<ExpandMoreIcon />}
          sx={{ ...JOBS_TARGET_SX, mt: 2 }}>
          {loadingMore ? 'Loading more jobs' : 'Show more jobs'}
        </Button>
      ) : null}
    </Box>
  );
}
