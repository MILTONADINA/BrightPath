/**
 * Alumni Donations
 * Track and manage alumni donations
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import VolunteerActivismIcon from "@mui/icons-material/VolunteerActivism";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import GroupIcon from "@mui/icons-material/Group";
import EventIcon from "@mui/icons-material/Event";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useAlumniDonations, useAlumniDonationStats, useAlumniStatistics } from "@/hooks/queries/useDocumentsAlumni";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface Donation { id: string; donor_name: string; amount: number; currency: string; donation_type: string; donation_date: string; thank_you_sent: boolean; }
interface DonationStats { total: number; count: number; averageAmount: number; topDonors: { name: string; amount: number }[]; }
interface AlumniStats { totalAlumni: number; activeAlumni: number; totalDonations: number; }

export default function AlumniDonations() {
  const { t } = useTranslation('pages');
  const [year, setYear] = useState<number | undefined>(new Date().getFullYear());
  
  const { data: donations, isLoading, error: donationsError } = useAlumniDonations({});
  const { data: donationStats, error: donationStatsError } = useAlumniDonationStats(year);
  const { data: alumniStats, error: alumniStatsError } = useAlumniStatistics();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedDonations = (donations || []) as unknown as Donation[];
  const typedStats = (donationStats || { total: 0, count: 0, averageAmount: 0, topDonors: [] }) as DonationStats;
  const typedAlumniStats = (alumniStats || { totalAlumni: 0, activeAlumni: 0, totalDonations: 0 }) as AlumniStats;

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 5 }, (_, i) => currentYear - i);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Alumni Donations" description="Track and manage alumni donations" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Donations</CardTitle>
            <VolunteerActivismIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>${typedStats.total?.toLocaleString() || 0}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Donation Count</CardTitle>
            <TrendingUpIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedStats.count || 0}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Average Donation</CardTitle>
            <VolunteerActivismIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>${typedStats.averageAmount?.toFixed(0) || 0}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Alumni</CardTitle>
            <GroupIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{typedAlumniStats.activeAlumni || 0}</Box></CardContent>
        </Card>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label>Filter by Year</Label>
        <Select value={year?.toString() || "all"} onValueChange={(v) => setYear(v === "all" ? undefined : parseInt(v))}>
          <SelectTrigger sx={{ width: '150px' }}><SelectValue placeholder="All years" /></SelectTrigger>
          <SelectContent><SelectItem value="all">All Years</SelectItem>{years.map(y => <SelectItem key={y} value={y.toString()}>{y}</SelectItem>)}</SelectContent>
        </Select>
      </Box>

      <Card>
        <CardHeader><CardTitle>Recent Donations</CardTitle><CardDescription>{typedDonations.length} donations</CardDescription></CardHeader>
        <CardContent>
          {typedDonations.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Donor</TableHead><TableHead>Amount</TableHead><TableHead>Type</TableHead><TableHead>Date</TableHead><TableHead sx={{ textAlign: 'center' }}>Thank You</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedDonations.map((don) => (
                  <TableRow key={don.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{don.donor_name}</TableCell>
                    <TableCell sx={{ fontWeight: 700, color: 'success.main' }}>{don.currency || "$"}{don.amount?.toLocaleString()}</TableCell>
                    <TableCell><Badge variant="outline">{don.donation_type}</Badge></TableCell>
                    <TableCell>{format(new Date(don.donation_date), "MMM d, yyyy")}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={don.thank_you_sent ? "default" : "secondary"}>{don.thank_you_sent ? "Sent" : "Pending"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><VolunteerActivismIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No donations found</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
