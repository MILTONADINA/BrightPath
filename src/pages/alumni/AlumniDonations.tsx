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
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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
    <div className="space-y-6">
      <PageHeader title="Alumni Donations" description="Track and manage alumni donations" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Donations</CardTitle>
            <VolunteerActivismIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">${typedStats.total?.toLocaleString() || 0}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Donation Count</CardTitle>
            <TrendingUpIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedStats.count || 0}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Average Donation</CardTitle>
            <VolunteerActivismIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">${typedStats.averageAmount?.toFixed(0) || 0}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Alumni</CardTitle>
            <GroupIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{typedAlumniStats.activeAlumni || 0}</div></CardContent>
        </Card>
      </div>

      <div className="space-y-2">
        <Label>Filter by Year</Label>
        <Select value={year?.toString() || "all"} onValueChange={(v) => setYear(v === "all" ? undefined : parseInt(v))}>
          <SelectTrigger className="w-[150px]"><SelectValue placeholder="All years" /></SelectTrigger>
          <SelectContent><SelectItem value="all">All Years</SelectItem>{years.map(y => <SelectItem key={y} value={y.toString()}>{y}</SelectItem>)}</SelectContent>
        </Select>
      </div>

      <Card>
        <CardHeader><CardTitle>Recent Donations</CardTitle><CardDescription>{typedDonations.length} donations</CardDescription></CardHeader>
        <CardContent>
          {typedDonations.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Donor</TableHead><TableHead>Amount</TableHead><TableHead>Type</TableHead><TableHead>Date</TableHead><TableHead className="text-center">Thank You</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedDonations.map((don) => (
                  <TableRow key={don.id}>
                    <TableCell className="font-medium">{don.donor_name}</TableCell>
                    <TableCell className="font-bold text-green-600">{don.currency || "$"}{don.amount?.toLocaleString()}</TableCell>
                    <TableCell><Badge variant="outline">{don.donation_type}</Badge></TableCell>
                    <TableCell>{format(new Date(don.donation_date), "MMM d, yyyy")}</TableCell>
                    <TableCell className="text-center"><Badge variant={don.thank_you_sent ? "default" : "secondary"}>{don.thank_you_sent ? "Sent" : "Pending"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><VolunteerActivismIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No donations found</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
