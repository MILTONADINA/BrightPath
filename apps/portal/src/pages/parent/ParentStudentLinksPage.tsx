/**
 * Parent Student Links Page
 * Manage parent-student relationships and permissions
 */

import FamilyRestroomIcon from "@mui/icons-material/FamilyRestroom";
import { ErrorState } from "@/components/shared/ErrorState";
import PersonIcon from "@mui/icons-material/Person";
import LinkIcon from "@mui/icons-material/Link";
import DeleteIcon from "@mui/icons-material/Delete";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useParentStudentLinks } from "@/hooks/useParentStudentLinks";
import { useAuth } from "@/contexts/AuthContext";

import Box from "@mui/material/Box";
import { useNavigate } from "react-router-dom";

interface ParentStudentLink { id: string; relationship?: string; is_primary?: boolean; can_view_grades?: boolean; can_view_fees?: boolean; can_make_payments?: boolean; students?: { first_name?: string; last_name?: string; admission_number?: string } }

export default function ParentStudentLinksPage() {
  const { user, } = useAuth();
  const { data: links, isLoading, error, } = useParentStudentLinks(user?.id || "");
  const navigate = useNavigate();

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
  const typedLinks = (links || []) as ParentStudentLink[];
  const primaryLinks = typedLinks.filter(l => l.is_primary);
  const canPayLinks = typedLinks.filter(l => l.can_make_payments);

  const relationshipColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { mother: "secondary", father: "secondary", guardian: "success", other: "outline" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Linked Students" description="Manage your linked students" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Links</CardTitle>
            <LinkIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedLinks.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Primary</CardTitle>
            <FamilyRestroomIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{primaryLinks.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Can Pay</CardTitle>
            <PersonIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{canPayLinks.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Students</CardTitle>
            <PersonIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{typedLinks.length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Student Links</CardTitle><CardDescription>{typedLinks.length} linked students</CardDescription></CardHeader>
        <CardContent>
          {typedLinks.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Student</TableHead><TableHead sx={{ textAlign: 'center' }}>Relationship</TableHead><TableHead sx={{ textAlign: 'center' }}>Primary</TableHead><TableHead sx={{ textAlign: 'center' }}>Grades</TableHead><TableHead sx={{ textAlign: 'center' }}>Fees</TableHead><TableHead sx={{ textAlign: 'center' }}>Payments</TableHead><TableHead sx={{ textAlign: 'center' }}>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedLinks.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{l.students?.first_name} {l.students?.last_name} ({l.students?.admission_number})</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={relationshipColors[l.relationship || ""] || "outline"}>{l.relationship || "-"}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{l.is_primary ? "✓" : "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{l.can_view_grades ? "✓" : "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{l.can_view_fees ? "✓" : "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{l.can_make_payments ? "✓" : "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Button size="sm" variant="outline" aria-label="Open Guardian reviews" onClick={() => void navigate("/identity/guardian-reviews")} sx={{ color: 'error.main' }}>
                        <DeleteIcon sx={{ height: 16, width: 16 }} />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><FamilyRestroomIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No linked students</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
