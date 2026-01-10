/**
 * Countries Manager
 * View and manage supported countries
 */

import PublicIcon from "@mui/icons-material/Public";
import { ErrorState } from "@/components/shared/ErrorState";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import PhoneIcon from "@mui/icons-material/Phone";
import FlagIcon from "@mui/icons-material/Flag";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useCountries } from "@/hooks/useCountries";
import { useTranslation } from "react-i18next";

interface Country { code: string; name: string; currency: string; phoneCode: string; }

export default function CountriesManager() {
  const { t } = useTranslation('pages');
  const { countries, isLoading, error } = useCountries();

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
  const typedCountries = (countries || []) as Country[];
  const currencies = [...new Set(typedCountries.map(c => c.currency))];
  const withPhone = typedCountries.filter(c => c.phoneCode);

  return (
    <div className="space-y-6">
      <PageHeader title="Countries Manager" description="View supported countries and their settings" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Countries</CardTitle>
            <PublicIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedCountries.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Currencies</CardTitle>
            <AttachMoneyIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{currencies.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">With Phone Code</CardTitle>
            <PhoneIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{withPhone.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Regions</CardTitle>
            <FlagIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">Africa</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Countries</CardTitle><CardDescription>{typedCountries.length} countries</CardDescription></CardHeader>
        <CardContent>
          {typedCountries.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Code</TableHead><TableHead>Currency</TableHead><TableHead>Phone Code</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedCountries.slice(0, 30).map((country) => (
                  <TableRow key={country.code}>
                    <TableCell className="font-medium">{country.name}</TableCell>
                    <TableCell><Badge variant="outline">{country.code}</Badge></TableCell>
                    <TableCell><Badge className="bg-green-100 text-green-800">{country.currency}</Badge></TableCell>
                    <TableCell>{country.phoneCode || "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><PublicIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No countries</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
