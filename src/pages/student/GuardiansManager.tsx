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

interface Guardian { id: string; first_name: string; last_name: string; title?: string; phone_primary: string; email?: string; occupation?: string; preferred_contact_method?: string; sms_opt_in?: boolean; email_opt_in?: boolean; }

export default function GuardiansManager() {
  const { t } = useTranslation('pages');
  const { data: guardians, isLoading, error: guardiansError } = useGuardians();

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
  const typedGuardians = (guardians || []) as Guardian[];
  const withEmail = typedGuardians.filter(g => g.email);
  const smsOptIn = typedGuardians.filter(g => g.sms_opt_in);

  return (
    <div className="space-y-6">
      <PageHeader title="Guardians Manager" description="View and manage student guardians" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Guardians</CardTitle>
            <PeopleIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedGuardians.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">With Email</CardTitle>
            <EmailIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{withEmail.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">SMS Opt-In</CardTitle>
            <ContactPhoneIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{smsOptIn.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Coverage</CardTitle>
            <PersonIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{typedGuardians.length > 0 ? Math.round((withEmail.length / typedGuardians.length) * 100) : 0}%</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Guardians</CardTitle><CardDescription>{typedGuardians.length} registered</CardDescription></CardHeader>
        <CardContent>
          {typedGuardians.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Phone</TableHead><TableHead>Email</TableHead><TableHead>Occupation</TableHead><TableHead className="text-center">Contact Method</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedGuardians.slice(0, 30).map((guardian) => (
                  <TableRow key={guardian.id}>
                    <TableCell className="font-medium">{guardian.title ? `${guardian.title}. ` : ""}{guardian.first_name} {guardian.last_name}</TableCell>
                    <TableCell>{guardian.phone_primary}</TableCell>
                    <TableCell>{guardian.email || "-"}</TableCell>
                    <TableCell>{guardian.occupation || "-"}</TableCell>
                    <TableCell className="text-center"><Badge variant="outline">{guardian.preferred_contact_method || "phone"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><PeopleIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No guardians</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
