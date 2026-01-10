/**
 * Guardians Manager
 * View and manage guardians and parent contacts
 */

import PersonIcon from "@mui/icons-material/Person";
import { ErrorState } from "@/components/shared/ErrorState";
import ContactPhoneIcon from "@mui/icons-material/ContactPhone";
import FamilyRestroomIcon from "@mui/icons-material/FamilyRestroom";
import LinkIcon from "@mui/icons-material/Link";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useGuardians } from "@/hooks/useGuardians";
import { useTranslation } from "react-i18next";

interface Guardian { id: string; first_name: string; last_name: string; phone_primary: string; email?: string; preferred_contact_method?: string; occupation?: string; is_primary?: boolean; student_guardians?: { relationship: string; is_primary_contact: boolean }[] }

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
  const primaryContacts = typedGuardians.filter(g => g.student_guardians?.some(sg => sg.is_primary_contact));

  const contactColors: Record<string, string> = { sms: "bg-green-100 text-green-800", email: "bg-blue-100 text-blue-800", phone_call: "bg-purple-100 text-purple-800", whatsapp: "bg-teal-100 text-teal-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Guardians Manager" description="View and manage guardians and parent contacts" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Guardians</CardTitle>
            <FamilyRestroomIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedGuardians.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">With Email</CardTitle>
            <ContactPhoneIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{withEmail.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Primary Contacts</CardTitle>
            <PersonIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{primaryContacts.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Linked</CardTitle>
            <LinkIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{typedGuardians.filter(g => g.student_guardians && g.student_guardians.length > 0).length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Guardians</CardTitle><CardDescription>{typedGuardians.length} guardians</CardDescription></CardHeader>
        <CardContent>
          {typedGuardians.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Phone</TableHead><TableHead>Email</TableHead><TableHead>Occupation</TableHead><TableHead className="text-center">Contact Method</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedGuardians.slice(0, 25).map((g) => (
                  <TableRow key={g.id}>
                    <TableCell className="font-medium">{g.first_name} {g.last_name}</TableCell>
                    <TableCell>{g.phone_primary}</TableCell>
                    <TableCell>{g.email || "-"}</TableCell>
                    <TableCell>{g.occupation || "-"}</TableCell>
                    <TableCell className="text-center"><Badge className={contactColors[g.preferred_contact_method || ""] || ""}>{g.preferred_contact_method || "phone"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><FamilyRestroomIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No guardians</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
