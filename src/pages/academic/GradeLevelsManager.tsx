/**
 * Grade Levels Manager
 * View and manage academic grade levels
 */

import SchoolIcon from "@mui/icons-material/School";
import { ErrorState } from "@/components/shared/ErrorState";
import FormatListNumberedIcon from "@mui/icons-material/FormatListNumbered";
import CategoryIcon from "@mui/icons-material/Category";
import LayersIcon from "@mui/icons-material/Layers";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useGradeLevels } from "@/hooks/useGradeLevels";
import { useTranslation } from "react-i18next";

interface GradeLevel { id: string; name: string; code: string; level: number; education_level?: string; }

export default function GradeLevelsManager() {
  const { t } = useTranslation('pages');
  const { gradeLevels, isLoading, error } = useGradeLevels();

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
  const typedLevels = (gradeLevels || []) as GradeLevel[];
  const byEducation = typedLevels.reduce((acc, lvl) => { 
    const key = lvl.education_level || "Other"; 
    acc[key] = (acc[key] || 0) + 1; 
    return acc; 
  }, {} as Record<string, number>);
  const educationLevels = Object.keys(byEducation);

  const levelColors: Record<string, string> = { primary: "bg-blue-100 text-blue-800", secondary: "bg-green-100 text-green-800", tertiary: "bg-purple-100 text-purple-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Grade Levels Manager" description="View and manage academic grade levels" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Levels</CardTitle>
            <FormatListNumberedIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedLevels.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Education Types</CardTitle>
            <CategoryIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{educationLevels.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Primary</CardTitle>
            <SchoolIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{byEducation["primary"] || 0}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Secondary</CardTitle>
            <LayersIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{byEducation["secondary"] || 0}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Grade Levels</CardTitle><CardDescription>{typedLevels.length} levels</CardDescription></CardHeader>
        <CardContent>
          {typedLevels.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Code</TableHead><TableHead className="text-center">Level</TableHead><TableHead className="text-center">Education Type</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedLevels.sort((a, b) => a.level - b.level).map((lvl) => (
                  <TableRow key={lvl.id}>
                    <TableCell className="font-medium">{lvl.name}</TableCell>
                    <TableCell><Badge variant="outline">{lvl.code}</Badge></TableCell>
                    <TableCell className="text-center font-bold">{lvl.level}</TableCell>
                    <TableCell className="text-center"><Badge className={levelColors[lvl.education_level?.toLowerCase() || ""] || ""}>{lvl.education_level || "Other"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><SchoolIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No grade levels</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
