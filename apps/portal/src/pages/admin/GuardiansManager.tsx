/**
 * Guardians Manager
 * View and manage guardians and parent contacts
 */

import { useState } from "react";
import PersonIcon from "@mui/icons-material/Person";
import { ErrorState } from "@/components/shared/ErrorState";
import ContactPhoneIcon from "@mui/icons-material/ContactPhone";
import FamilyRestroomIcon from "@mui/icons-material/FamilyRestroom";
import LinkIcon from "@mui/icons-material/Link";
import CircularProgress from "@mui/material/CircularProgress";
import TablePagination from "@mui/material/TablePagination";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useGuardians } from "@/hooks/useGuardians";

import Box from "@mui/material/Box";

interface Guardian { id: string; first_name: string; last_name: string; phone_primary: string; email?: string; preferred_contact_method?: string; occupation?: string; is_primary?: boolean; student_guardians?: { relationship: string; is_primary_contact: boolean }[] }

export default function GuardiansManager() {
  const [page, setPage] = useState(0);
  const { data: guardians, isLoading, error, } = useGuardians();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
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
  const rowsPerPage = 25;
  const safePage = Math.min(page, Math.max(Math.ceil(typedGuardians.length / rowsPerPage) - 1, 0));
  const withEmail = typedGuardians.filter(g => g.email);
  const primaryContacts = typedGuardians.filter(g => g.student_guardians?.some(sg => sg.is_primary_contact));

  const contactColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { sms: "success", email: "secondary", phone_call: "secondary", whatsapp: "success" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Guardians Manager" description="View and manage guardians and parent contacts" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Guardians</CardTitle>
            <FamilyRestroomIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedGuardians.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>With Email</CardTitle>
            <ContactPhoneIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{withEmail.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Primary Contacts</CardTitle>
            <PersonIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{primaryContacts.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Linked</CardTitle>
            <LinkIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{typedGuardians.filter(g => g.student_guardians && g.student_guardians.length > 0).length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Guardians</CardTitle><CardDescription>{typedGuardians.length} guardians</CardDescription></CardHeader>
        <CardContent>
          {typedGuardians.length > 0 ? (
            <Box>
              <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Phone</TableHead><TableHead>Email</TableHead><TableHead>Occupation</TableHead><TableHead sx={{ textAlign: 'center' }}>Contact Method</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedGuardians.slice(safePage * rowsPerPage, (safePage + 1) * rowsPerPage).map((g) => (
                  <TableRow key={g.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{g.first_name} {g.last_name}</TableCell>
                    <TableCell>{g.phone_primary}</TableCell>
                    <TableCell>{g.email || "-"}</TableCell>
                    <TableCell>{g.occupation || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={contactColors[g.preferred_contact_method || ""] || "outline"}>{g.preferred_contact_method || "phone"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
              </Table>
              <TablePagination
                component="div"
                count={typedGuardians.length}
                page={safePage}
                rowsPerPage={rowsPerPage}
                rowsPerPageOptions={[rowsPerPage]}
                onPageChange={(_event, nextPage) => setPage(nextPage)}
              />
            </Box>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><FamilyRestroomIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No guardians</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
