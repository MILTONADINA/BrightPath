/**
 * Guardians Manager
 * View and manage student guardians
 */

import PeopleIcon from "@mui/icons-material/People";
import { ErrorState } from "@/components/shared/ErrorState";
import PersonIcon from "@mui/icons-material/Person";
import ContactPhoneIcon from "@mui/icons-material/ContactPhone";
import EmailIcon from "@mui/icons-material/Email";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useGuardians } from "@/hooks/useGuardians";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface Guardian { id: string; first_name: string; last_name: string; title?: string; phone_primary: string; email?: string; occupation?: string; preferred_contact_method?: string; sms_opt_in?: boolean; email_opt_in?: boolean; }

export default function GuardiansManager() {
  const { t } = useTranslation('pages');
  const { data: guardians, isLoading, error: guardiansError } = useGuardians();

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
  const typedGuardians = (guardians || []) as Guardian[];
  const withEmail = typedGuardians.filter(g => g.email);
  const smsOptIn = typedGuardians.filter(g => g.sms_opt_in);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Guardians Manager" description="View and manage student guardians" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Guardians</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedGuardians.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>With Email</CardTitle>
            <EmailIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{withEmail.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>SMS Opt-In</CardTitle>
            <ContactPhoneIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{smsOptIn.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Coverage</CardTitle>
            <PersonIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{typedGuardians.length > 0 ? Math.round((withEmail.length / typedGuardians.length) * 100) : 0}%</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Guardians</CardTitle><CardDescription>{typedGuardians.length} registered</CardDescription></CardHeader>
        <CardContent>
          {typedGuardians.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Phone</TableHead><TableHead>Email</TableHead><TableHead>Occupation</TableHead><TableHead sx={{ textAlign: 'center' }}>Contact Method</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedGuardians.slice(0, 30).map((guardian) => (
                  <TableRow key={guardian.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{guardian.title ? `${guardian.title}. ` : ""}{guardian.first_name} {guardian.last_name}</TableCell>
                    <TableCell>{guardian.phone_primary}</TableCell>
                    <TableCell>{guardian.email || "-"}</TableCell>
                    <TableCell>{guardian.occupation || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant="outline">{guardian.preferred_contact_method || "phone"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><PeopleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No guardians</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
