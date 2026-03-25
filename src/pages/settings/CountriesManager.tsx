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
import Box from "@mui/material/Box";

interface Country { code: string; name: string; currency: string; phoneCode: string; }

export default function CountriesManager() {
  const { t } = useTranslation('pages');
  const { countries, isLoading, error } = useCountries();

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
  const typedCountries = (countries || []) as Country[];
  const currencies = [...new Set(typedCountries.map(c => c.currency))];
  const withPhone = typedCountries.filter(c => c.phoneCode);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Countries Manager" description="View supported countries and their settings" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Countries</CardTitle>
            <PublicIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedCountries.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Currencies</CardTitle>
            <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{currencies.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>With Phone Code</CardTitle>
            <PhoneIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{withPhone.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Regions</CardTitle>
            <FlagIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>Africa</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Countries</CardTitle><CardDescription>{typedCountries.length} countries</CardDescription></CardHeader>
        <CardContent>
          {typedCountries.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Code</TableHead><TableHead>Currency</TableHead><TableHead>Phone Code</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedCountries.slice(0, 30).map((country) => (
                  <TableRow key={country.code}>
                    <TableCell sx={{ fontWeight: 500 }}>{country.name}</TableCell>
                    <TableCell><Badge variant="outline">{country.code}</Badge></TableCell>
                    <TableCell><Badge sx={{ bgcolor: 'success.light', color: 'success.main' }}>{country.currency}</Badge></TableCell>
                    <TableCell>{country.phoneCode || "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><PublicIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No countries</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
