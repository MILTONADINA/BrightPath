/**
 * Households Manager
 * View and manage household groupings for family billing
 */

import FamilyRestroomIcon from "@mui/icons-material/FamilyRestroom";
import { ErrorState } from "@/components/shared/ErrorState";
import HomeIcon from "@mui/icons-material/Home";
import PersonIcon from "@mui/icons-material/Person";
import LinkIcon from "@mui/icons-material/Link";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useHouseholds } from "@/hooks/useHouseholds";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface Household { id: string; household_name: string; phone?: string | null; email?: string | null; address?: string | null; primary_guardian_id?: string | null; created_at: string }

export default function HouseholdsManager() {
  const { t } = useTranslation('pages');
  const { households, isLoading, error } = useHouseholds();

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
  const typedHouseholds = (households || []) as Household[];
  const withEmail = typedHouseholds.filter(h => h.email);
  const withPhone = typedHouseholds.filter(h => h.phone);
  const withGuardian = typedHouseholds.filter(h => h.primary_guardian_id);

  return (
    <div className="space-y-6">
      <PageHeader title="Households Manager" description="View and manage household groupings for family billing" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Households</CardTitle>
            <HomeIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedHouseholds.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">With Email</CardTitle>
            <FamilyRestroomIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{withEmail.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">With Phone</CardTitle>
            <PersonIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{withPhone.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">With Guardian</CardTitle>
            <LinkIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{withGuardian.length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Households</CardTitle><CardDescription>{typedHouseholds.length} households</CardDescription></CardHeader>
        <CardContent>
          {typedHouseholds.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Phone</TableHead><TableHead>Email</TableHead><TableHead>Address</TableHead><TableHead>Created</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedHouseholds.slice(0, 20).map((h) => (
                  <TableRow key={h.id}>
                    <TableCell className="font-medium">{h.household_name}</TableCell>
                    <TableCell>{h.phone || "-"}</TableCell>
                    <TableCell>{h.email || "-"}</TableCell>
                    <TableCell>{h.address?.slice(0, 30) || "-"}</TableCell>
                    <TableCell>{format(new Date(h.created_at), "MMM d, yyyy")}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><HomeIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No households</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
