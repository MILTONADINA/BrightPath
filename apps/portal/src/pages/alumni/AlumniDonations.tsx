/**
 * Alumni Donations — PROTOTYPE records view.
 *
 * FR-012 / US-49.6 (BP-BLUEPRINT-0732): populated screens and a donation
 * prototype never make a capability complete or available. Donations have no
 * consent, privacy, money or release evidence, so this screen makes no
 * completion or availability claim and says so. No hardcoded currency: a gift
 * without a recorded currency is shown as such (donation-money.ts).
 * FR-013: online only. Offline shows an explicit state; nothing is saved on
 * the device and no donation effect is cached or queued.
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import VolunteerActivismIcon from "@mui/icons-material/VolunteerActivism";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import GroupIcon from "@mui/icons-material/Group";

import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useAlumniDonations, useAlumniDonationStats } from "@/hooks/queries/useDocumentsAlumni";
import { useAlumniStats } from "@/hooks/useAlumni";
import { formatDbDate } from "@/lib/db-calendar-date";

import Box from "@mui/material/Box";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import { normalizeCurrencyCode } from "@/lib/fee-currency";
import { divideExactMoneyByInteger } from "@/lib/exact-money";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { formatAlumniDonationMoney, formatAlumniDonationTotal } from "./international/donation-money";

const PAGE_TITLE = "Alumni Donations";
const PAGE_DESCRIPTION = "Prototype records view. Not a released capability.";

function isForbidden(error: unknown): boolean {
  const status = (error as { response?: { status?: number } } | null)?.response?.status;
  return status === 401 || status === 403;
}

/** FR-012: the capability is a prototype without its evidence. */
function PrototypeNotice() {
  return (
    <Alert severity="warning" data-testid="donations-prototype-notice">
      <AlertTitle>Prototype: not a working donation capability</AlertTitle>
      This screen only lists donation records already entered by staff. Alumni giving has no
      consent, privacy, money or release evidence yet, so it is not offered to alumni and these
      records do not show that the feature is finished. No payment, M-Pesa, SMS or WhatsApp
      provider is connected.
    </Alert>
  );
}

// `amount` is @db.Decimal(12,2) — an exact decimal STRING on the wire.
interface Donation { id: string; donor_name: string; amount: string; currency: string | null; donation_type: string; donation_date: string; thank_you_sent: boolean; }
/**
 * The real /alumni/stats/donations payload (backend/src/alumni/
 * alumni-stats.service.ts). `totalAmount` is `null` ON PURPOSE when the gifts
 * span more than one denomination or any of them has no currency recorded —
 * alumni_contributions.currency is `String? @db.VarChar(3)` with NO default and
 * the write DTO makes it optional. The old local type declared it `number`, so
 * the null was typed away and `null?.toLocaleString() || 0` printed "$0" over
 * real money.
 */
interface DonationStats {
  totalDonations: number;
  /**
   * INV-MONEY-002: an exact decimal STRING (`Prisma.Decimal.toFixed(2)`), or
   * `'0.00'` for an empty tenant — NOT a number. Declaring it `number` let
   * `totalAmount / totalDonations` below rely on JS string coercion, and let
   * `formatCurrency` receive a string it never declared.
   */
  totalAmount: string | null;
  currency?: string | null;
  mixedCurrency?: boolean;
  unknownCurrency?: boolean;
  amountsByCurrency?: Array<{ currency: string | null; amount: string }>;
  byType?: Record<string, number>;
}

export default function AlumniDonations() {
  const isOnline = useOnlineStatus();
  const [year, setYear] = useState<number | undefined>(new Date().getFullYear());

  const { data: donations, isLoading, error: donationsError, refetch: refetchDonations } = useAlumniDonations({});
  const { data: donationStats, error: donationStatsError, refetch: refetchDonationStats } = useAlumniDonationStats(year);
  // GET /alumni/stats/overview returns activeAlumni; /alumni/statistics does not.
  const { data: alumniStats, error: alumniStatsError, refetch: refetchAlumniStats } = useAlumniStats();

  // FR-013: explicit offline state; nothing held on the device is shown as current.
  if (!isOnline) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader title={PAGE_TITLE} description={PAGE_DESCRIPTION} />
        <PrototypeNotice />
        <Alert severity="info" role="status" data-testid="donations-offline">
          <AlertTitle>Offline</AlertTitle>
          You are offline. Nothing is saved on this device and no donation is cached or queued.
          Reconnect to load the records.
        </Alert>
      </Box>
    );
  }

  if (isLoading) {
    return <Box role="status" aria-label="Loading donation records" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }


  const error = donationsError || donationStatsError || alumniStatsError;
  // INV-TRUTH-001: failed donation/alumni reads cannot become zero gifts or donors.
  if (error && isForbidden(error)) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader title={PAGE_TITLE} description={PAGE_DESCRIPTION} />
        <Alert severity="error" role="alert" data-testid="donations-denied">
          <AlertTitle>Access denied</AlertTitle>
          You do not have permission to view donation records for this school.
        </Alert>
      </Box>
    );
  }
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
        retry={() => { void Promise.all([refetchDonations(), refetchDonationStats(), refetchAlumniStats()]); }}
      />
    );
  }
  const typedDonations = (donations || []) as unknown as Donation[];
  const typedStats = (donationStats || { totalDonations: 0, totalAmount: '0.00' }) as DonationStats;
  const activeAlumni = alumniStats?.activeAlumni ?? 0;

  // A `null` total is the server saying "there is no single number that means
  // anything here" — never 0, and never a dollar sign over a shilling ledger.
  const donationTotal = (): string =>
    formatAlumniDonationTotal(typedStats.totalAmount, typedStats.currency, typedStats.amountsByCurrency);

  const averageDonation = (): string => {
    // Dividing a coerced 0 by the count produced a confident "$0" average for a
    // tenant whose gifts simply span two currencies. No known single currency,
    // no average: a denomination is never assumed.
    if (!normalizeCurrencyCode(typedStats.currency)) return "—";
    const average = divideExactMoneyByInteger(
      typedStats.totalAmount,
      typedStats.totalDonations,
    );
    if (average === null) {
      return "—";
    }
    return formatAlumniDonationMoney(average, typedStats.currency);
  };

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 5 }, (_, i) => currentYear - i);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title={PAGE_TITLE} description={PAGE_DESCRIPTION} />
      <PrototypeNotice />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Donations</CardTitle>
            <VolunteerActivismIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{donationTotal()}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Donation Count</CardTitle>
            <TrendingUpIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedStats.totalDonations || 0}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Average Donation</CardTitle>
            <VolunteerActivismIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{averageDonation()}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Alumni</CardTitle>
            <GroupIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{activeAlumni}</Box></CardContent>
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
        <CardHeader><CardTitle>Donation records</CardTitle><CardDescription>{typedDonations.length} records entered by staff</CardDescription></CardHeader>
        <CardContent>
          {typedDonations.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Donor</TableHead><TableHead>Amount</TableHead><TableHead>Type</TableHead><TableHead>Date</TableHead><TableHead sx={{ textAlign: 'center' }}>Thank-you recorded</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedDonations.map((don) => (
                  <TableRow key={don.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{don.donor_name}</TableCell>
                    <TableCell sx={{ fontWeight: 700, color: 'success.main' }}>{formatAlumniDonationMoney(don.amount, don.currency)}</TableCell>
                    <TableCell><Badge variant="outline">{don.donation_type}</Badge></TableCell>
                    <TableCell>{formatDbDate(don.donation_date, "MMM d, yyyy")}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={don.thank_you_sent ? "default" : "secondary"}>{don.thank_you_sent ? "Recorded" : "Not recorded"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><VolunteerActivismIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No donation records for this school.</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
