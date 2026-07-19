/**
 * Tab content components for Alumni Dashboard:
 * AlumniDirectory, DonationsTable, AlumniEvents, MentorsList
 */

import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import Box from "@mui/material/Box";
import { sanitizeUrl } from '@/lib/security';

export interface AlumnusRecord {
  id: string;
  graduation_year?: number;
  current_occupation?: string;
  current_company?: string;
  current_location?: string;
  is_willing_to_mentor?: boolean;
  linkedin_url?: string;
  bio?: string;
  students?: { first_name?: string; last_name?: string };
}

export interface DonationRecord {
  id: string;
  is_anonymous?: boolean;
  donation_type?: string;
  purpose?: string;
  currency?: string;
  amount?: number;
  donation_date?: string;
  alumni?: { students?: { first_name?: string; last_name?: string } };
}

export interface EventRecord {
  id: string;
  title?: string;
  description?: string;
  event_type?: string;
  event_date?: string;
  location?: string;
}

export function AlumniDirectory({ alumni }: { alumni: AlumnusRecord[] }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', lg: 'repeat(3, 1fr)' }, gap: 2 }}>
      {alumni.map((alumnus) => (
        <Card key={alumnus.id}>
          <CardHeader>
            <CardTitle sx={{ fontSize: '1.125rem' }}>
              {alumnus.students?.first_name} {alumnus.students?.last_name}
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
              {alumnus.is_willing_to_mentor && (
                <Badge variant="secondary">Available for Mentorship</Badge>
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
                  {donation.currency} {donation.amount?.toLocaleString()}
                </Box>
                <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  {donation.donation_date && format(new Date(donation.donation_date), 'MMM dd, yyyy')}
                </Box>
              </Box>
            </Box>
          ))}
        </Box>
      </CardContent>
    </Card>
  );
}

export function AlumniEvents({ events }: { events: EventRecord[] }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', md: 'repeat(2, 1fr)' }, gap: 2 }}>
      {events.map((event) => (
        <Card key={event.id}>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span>{event.title}</span>
              <Badge>{event.event_type}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 2 }}>{event.description}</Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, fontSize: '0.875rem' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CalendarTodayIcon sx={{ height: 16, width: 16 }} />
                {event.event_date && format(new Date(event.event_date), 'MMM dd, yyyy')}
              </Box>
              {event.location && (
                <span>{event.location}</span>
              )}
            </Box>
          </CardContent>
        </Card>
      ))}
    </Box>
  );
}

export function MentorsList({ alumni }: { alumni: AlumnusRecord[] }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', lg: 'repeat(3, 1fr)' }, gap: 2 }}>
      {alumni.map((alumnus) => (
        <Card key={alumnus.id}>
          <CardHeader>
            <CardTitle sx={{ fontSize: '1.125rem' }}>
              {alumnus.students?.first_name} {alumnus.students?.last_name}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
              <div><strong>Occupation:</strong> {alumnus.current_occupation}</div>
              <div><strong>Company:</strong> {alumnus.current_company}</div>
              {/* Only render a live link for an http(s) URL — a user-set
                  linkedin_url of `javascript:…` would otherwise execute in the
                  portal origin on click (rel=noopener does not block it). */}
              {alumnus.linkedin_url && sanitizeUrl(alumnus.linkedin_url) && (
                <a href={sanitizeUrl(alumnus.linkedin_url) as string} target="_blank" rel="noopener noreferrer">
                  LinkedIn Profile
                </a>
              )}
              {alumnus.bio && (
                <Box component="p" sx={{ color: 'text.secondary', mt: 1 }}>{alumnus.bio}</Box>
              )}
            </Box>
          </CardContent>
        </Card>
      ))}
    </Box>
  );
}
