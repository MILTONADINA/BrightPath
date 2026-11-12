/**
 * Tab content components for Alumni Dashboard:
 * AlumniDirectory, DonationsTable, AlumniEvents, CareerNetworkList
 */

import { lazy, Suspense, useState } from 'react';
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import Button from '@mui/material/Button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDbDate } from '@/lib/db-calendar-date';
import Box from "@mui/material/Box";
import { sanitizeUrl } from '@/lib/security';
import { formatStoredFeeMoney } from '@/lib/fee-currency';

// Derived/real columns only. `is_willing_to_mentor` and `bio` were removed:
// neither is a column on the alumni table, so both were always undefined —
// every card body short-circuited to empty and the mentorship badge never
// rendered. See lib/api/alumni-mapper.ts for the derivation rules.
export interface AlumnusRecord {
  id: string;
  full_name?: string | null;
  graduation_year?: number;
  degree_earned?: string | null;
  current_occupation?: string | null;
  current_company?: string | null;
  current_location?: string | null;
  is_contactable?: boolean;
  linkedin_url?: string | null;
  students?: { first_name?: string | null; last_name?: string | null };
}

export interface DonationRecord {
  id: string;
  is_anonymous?: boolean;
  donation_type?: string;
  purpose?: string;
  currency?: string | null;
  amount?: string;
  donation_date?: string;
  alumni?: { students?: { first_name?: string; last_name?: string } };
}

export interface EventRecord {
  id: string;
  title?: string;
  description?: string;
  event_date?: string;
  location?: string;
}

/** Name from the alumni row, falling back to the joined student identity. */
function alumnusName(alumnus: AlumnusRecord): string {
  const joined = [alumnus.students?.first_name, alumnus.students?.last_name]
    .filter((p): p is string => !!p && p.trim().length > 0)
    .join(' ');
  return alumnus.full_name?.trim() || joined || 'Unnamed alumnus';
}

export function AlumniDirectory({ alumni }: { alumni: AlumnusRecord[] }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', lg: 'repeat(3, 1fr)' }, gap: 2 }}>
      {alumni.map((alumnus) => (
        <Card key={alumnus.id}>
          <CardHeader>
            <CardTitle sx={{ fontSize: '1.125rem' }}>
              {alumnusName(alumnus)}
            </CardTitle>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Class of {alumnus.graduation_year}</Box>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
              {alumnus.current_occupation && (
                <div>
                  <Box component="span" sx={{ fontWeight: 500 }}>Occupation:</Box> {alumnus.current_occupation}
                </div>
              )}
              {alumnus.current_company && (
                <div>
                  <Box component="span" sx={{ fontWeight: 500 }}>Company:</Box> {alumnus.current_company}
                </div>
              )}
              {alumnus.current_location && (
                <div>
                  <Box component="span" sx={{ fontWeight: 500 }}>Location:</Box> {alumnus.current_location}
                </div>
              )}
              {alumnus.degree_earned && (
                <div>
                  <Box component="span" sx={{ fontWeight: 500 }}>Degree:</Box> {alumnus.degree_earned}
                </div>
              )}
              {/* Was `is_willing_to_mentor && "Available for Mentorship"` — a
                  column that does not exist, so the badge never rendered. The
                  honest signal the table DOES record is is_contactable, and it
                  is only worth surfacing when it is FALSE: it warns an outreach
                  officer off emailing someone who opted out. Badging the
                  default-true case as "available for mentorship" would claim a
                  consent no alumnus ever gave. */}
              {alumnus.is_contactable === false && (
                <Badge variant="outline">Opted out of contact</Badge>
              )}
            </Box>
          </CardContent>
        </Card>
      ))}
    </Box>
  );
}

export function DonationsTable({ donations }: { donations: DonationRecord[] }) {
  return (
    <Card>
      <CardContent sx={{ pt: 3 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {donations.map((donation) => (
            <Box key={donation.id} sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', p: 2, borderRadius: '8px', border: 1, borderColor: 'divider' }}>
              <Box sx={{ flex: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                  <Box component="h4" sx={{ fontWeight: 600 }}>
                    {donation.is_anonymous ? 'Anonymous' :
                      `${donation.alumni?.students?.first_name} ${donation.alumni?.students?.last_name}`}
                  </Box>
                  <Badge variant="outline">{donation.donation_type}</Badge>
                </Box>
                <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {donation.purpose || 'General donation'}
                </Box>
              </Box>
              <Box sx={{ textAlign: 'right' }}>
                <Box sx={{ fontWeight: 700, fontSize: '1.125rem' }}>
                  {donation.amount && formatStoredFeeMoney(donation.amount, donation.currency)}
                </Box>
                <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  {donation.donation_date && formatDbDate(donation.donation_date, 'MMM dd, yyyy')}
                </Box>
              </Box>
            </Box>
          ))}
        </Box>
      </CardContent>
    </Card>
  );
}

// Feature 46 (US-46.4..US-46.7): staff entry point to one alumni event's
// registrations, check-in, attendance decisions and operator view. Loaded
// lazily so the directory tab costs nothing until an operator opens it; the
// server decides access and the view renders its denied state otherwise.
const AlumniEventOperationsView = lazy(
  () => import('./events/operations/AlumniEventOperationsView'),
);

export function AlumniEvents({ events }: { events: EventRecord[] }) {
  const [operationsFor, setOperationsFor] = useState<EventRecord | null>(null);
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', md: 'repeat(2, 1fr)' }, gap: 2 }}>
        {events.map((event) => (
          <Card key={event.id}>
            <CardHeader>
              <CardTitle>{event.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 2 }}>{event.description}</Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, fontSize: '0.875rem' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <CalendarTodayIcon sx={{ height: 16, width: 16 }} />
                  {event.event_date && formatDbDate(event.event_date, 'MMM dd, yyyy')}
                </Box>
                {event.location && (
                  <span>{event.location}</span>
                )}
              </Box>
              <Button
                variant="outlined"
                size="small"
                sx={{ mt: 2, minHeight: 48 }}
                aria-expanded={operationsFor?.id === event.id}
                aria-controls="alumni-event-operations"
                onClick={() => setOperationsFor(operationsFor?.id === event.id ? null : event)}
              >
                {operationsFor?.id === event.id ? 'Close event operations' : 'Event operations'}
              </Button>
            </CardContent>
          </Card>
        ))}
      </Box>
      {operationsFor && (
        <Box id="alumni-event-operations">
          <Suspense fallback={<Box role="status">Loading event operations…</Box>}>
            <AlumniEventOperationsView eventId={operationsFor.id} title={operationsFor.title} />
          </Suspense>
        </Box>
      )}
    </Box>
  );
}

/**
 * Career-network list — formerly `MentorsList`, fed by `is_willing_to_mentor`.
 *
 * That column does not exist on the alumni table, so the predicate was
 * undefined for every row and this tab showed nothing however many alumni the
 * school had. It is NOT remapped onto `is_contactable`: that column is NOT NULL
 * DEFAULT true and already means "reachable" (the backend counts it as
 * activeAlumni), so treating it as mentorship consent would advertise every
 * single alumnus as a mentor. Instead the tab now shows the alumni the school
 * may contact who have employment on file — real rows, no invented consent. A
 * mentorship programme needs its own opt-in column plus consent capture.
 */
export function CareerNetworkList({ alumni }: { alumni: AlumnusRecord[] }) {
  if (alumni.length === 0) {
    return (
      <Card>
        <CardContent sx={{ py: 5, textAlign: 'center', color: 'text.secondary' }}>
          <Box component="p" sx={{ fontWeight: 500, mb: 0.5 }}>No career profiles yet</Box>
          <Box component="p" sx={{ fontSize: '0.875rem' }}>
            Alumni appear here once an employment record is added and they have
            not opted out of contact.
          </Box>
        </CardContent>
      </Card>
    );
  }
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', lg: 'repeat(3, 1fr)' }, gap: 2 }}>
      {alumni.map((alumnus) => (
        <Card key={alumnus.id}>
          <CardHeader>
            <CardTitle sx={{ fontSize: '1.125rem' }}>
              {alumnusName(alumnus)}
            </CardTitle>
            {alumnus.graduation_year && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Class of {alumnus.graduation_year}</Box>
            )}
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
              {alumnus.current_occupation && (
                <div><strong>Occupation:</strong> {alumnus.current_occupation}</div>
              )}
              {alumnus.current_company && (
                <div><strong>Company:</strong> {alumnus.current_company}</div>
              )}
              {alumnus.current_location && (
                <div><strong>Location:</strong> {alumnus.current_location}</div>
              )}
              {/* Only render a live link for an http(s) URL — a user-set
                  linkedin_url of `javascript:…` would otherwise execute in the
                  portal origin on click (rel=noopener does not block it). */}
              {alumnus.linkedin_url && sanitizeUrl(alumnus.linkedin_url) && (
                <a href={sanitizeUrl(alumnus.linkedin_url) as string} target="_blank" rel="noopener noreferrer">
                  LinkedIn Profile
                </a>
              )}
            </Box>
          </CardContent>
        </Card>
      ))}
    </Box>
  );
}
