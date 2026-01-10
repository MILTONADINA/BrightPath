/**
 * Department Presets Page
 * View available department presets by institution level
 */

import BusinessIcon from "@mui/icons-material/Business";
import { ErrorState } from "@/components/shared/ErrorState";
import SchoolIcon from "@mui/icons-material/School";
import CategoryIcon from "@mui/icons-material/Category";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useDepartmentPresets } from "@/hooks/useDepartmentPresets";
import { useTranslation } from "react-i18next";

interface DepartmentPreset { id: string; name: string; code: string; type?: string; description?: string; tags?: string[] }

export default function DepartmentPresetsPage() {
  const { t } = useTranslation('pages');
  const { data: presets, isLoading, error: presetsError } = useDepartmentPresets();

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
  const typedPresets = (presets || []) as DepartmentPreset[];
  const academicPresets = typedPresets.filter(p => p.type === "academic");
  const adminPresets = typedPresets.filter(p => p.type === "administrative");

  const typeColors: Record<string, string> = { academic: "bg-blue-100 text-blue-800", administrative: "bg-purple-100 text-purple-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Department Presets" description="Standard department templates" />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total</CardTitle>
            <BusinessIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedPresets.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Academic</CardTitle>
            <SchoolIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{academicPresets.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Administrative</CardTitle>
            <CategoryIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{adminPresets.length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Presets</CardTitle><CardDescription>{typedPresets.length} department presets available</CardDescription></CardHeader>
        <CardContent>
          {typedPresets.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Code</TableHead><TableHead className="text-center">Type</TableHead><TableHead>Tags</TableHead><TableHead>Description</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedPresets.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell className="font-mono">{p.code}</TableCell>
                    <TableCell className="text-center"><Badge className={typeColors[p.type || ""] || ""}>{p.type || "-"}</Badge></TableCell>
                    <TableCell>{(p.tags || []).slice(0, 2).map((t) => <Badge key={t} variant="outline" className="mr-1">{t}</Badge>)}</TableCell>
                    <TableCell className="max-w-[200px] truncate text-muted-foreground">{p.description || "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><BusinessIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No presets available</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
