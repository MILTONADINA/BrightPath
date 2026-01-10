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
import { useParentStudentLinks, useDeleteParentStudentLink } from "@/hooks/useParentStudentLinks";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from "react-i18next";

interface ParentStudentLink { id: string; relationship?: string; is_primary?: boolean; can_view_grades?: boolean; can_view_fees?: boolean; can_make_payments?: boolean; students?: { first_name?: string; last_name?: string; admission_number?: string } }

export default function ParentStudentLinksPage() {
  const { t } = useTranslation('pages');
  const { user, error: authError } = useAuth();
  const { data: links, isLoading, error: linksError } = useParentStudentLinks(user?.id || "");
  const deleteLink = useDeleteParentStudentLink();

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
  const typedLinks = (links || []) as ParentStudentLink[];
  const primaryLinks = typedLinks.filter(l => l.is_primary);
  const canPayLinks = typedLinks.filter(l => l.can_make_payments);

  const relationshipColors: Record<string, string> = { mother: "bg-pink-100 text-pink-800", father: "bg-blue-100 text-blue-800", guardian: "bg-green-100 text-green-800", other: "bg-gray-100 text-gray-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Linked Students" description="Manage your linked students" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Links</CardTitle>
            <LinkIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedLinks.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Primary</CardTitle>
            <FamilyRestroomIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{primaryLinks.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Can Pay</CardTitle>
            <PersonIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{canPayLinks.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Students</CardTitle>
            <PersonIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{typedLinks.length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Student Links</CardTitle><CardDescription>{typedLinks.length} linked students</CardDescription></CardHeader>
        <CardContent>
          {typedLinks.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Student</TableHead><TableHead className="text-center">Relationship</TableHead><TableHead className="text-center">Primary</TableHead><TableHead className="text-center">Grades</TableHead><TableHead className="text-center">Fees</TableHead><TableHead className="text-center">Payments</TableHead><TableHead className="text-center">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedLinks.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="font-medium">{l.students?.first_name} {l.students?.last_name} ({l.students?.admission_number})</TableCell>
                    <TableCell className="text-center"><Badge className={relationshipColors[l.relationship || ""] || ""}>{l.relationship || "-"}</Badge></TableCell>
                    <TableCell className="text-center">{l.is_primary ? "✓" : "-"}</TableCell>
                    <TableCell className="text-center">{l.can_view_grades ? "✓" : "-"}</TableCell>
                    <TableCell className="text-center">{l.can_view_fees ? "✓" : "-"}</TableCell>
                    <TableCell className="text-center">{l.can_make_payments ? "✓" : "-"}</TableCell>
                    <TableCell className="text-center">
                      <Button size="sm" variant="outline" onClick={() => deleteLink.mutate(l.id)} className="text-red-600">
                        <DeleteIcon className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><FamilyRestroomIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No linked students</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
