/**
 * Program Catalog
 * Browse available academic programs
 */

import SchoolIcon from "@mui/icons-material/School";
import { ErrorState } from "@/components/shared/ErrorState";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { usePrograms } from "@/hooks/queries/useTertiaryTVET";
import { useTranslation } from "react-i18next";

interface Program { id: string; name: string; code: string; level: string; duration_years?: number; total_credits?: number; department?: string; description?: string; }

export default function ProgramCatalog() {
  const { t } = useTranslation('pages');
  const { data: programs, isLoading, error: programsError } = usePrograms();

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
  const typedPrograms = (programs || []) as unknown as Program[];
  const levels = Array.from(new Set(typedPrograms.map(p => p.level).filter(Boolean)));

  return (
    <div className="space-y-6">
      <PageHeader title="Program Catalog" description="Browse available academic programs" />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Programs</CardTitle>
            <SchoolIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedPrograms.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Program Levels</CardTitle>
            <MenuBookIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{levels.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Departments</CardTitle>
            <SchoolIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{new Set(typedPrograms.map(p => p.department).filter(Boolean)).size}</div></CardContent>
        </Card>
      </div>

      {typedPrograms.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {typedPrograms.map((program) => (
            <Card key={program.id} className="hover:shadow-lg transition-shadow">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <Badge variant="outline">{program.code}</Badge>
                  {program.level && <Badge>{program.level}</Badge>}
                </div>
                <CardTitle className="mt-2">{program.name}</CardTitle>
                {program.department && <CardDescription>{program.department}</CardDescription>}
              </CardHeader>
              <CardContent className="space-y-2">
                {program.description && <p className="text-sm text-muted-foreground line-clamp-2">{program.description}</p>}
                <div className="flex gap-4 text-sm text-muted-foreground">
                  {program.duration_years && (
                    <div className="flex items-center gap-1"><AccessTimeIcon className="h-4 w-4" />{program.duration_years} years</div>
                  )}
                  {program.total_credits && (
                    <div className="flex items-center gap-1"><MenuBookIcon className="h-4 w-4" />{program.total_credits} credits</div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <SchoolIcon className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-30" />
            <h3 className="text-lg font-semibold mb-2">No Programs Available</h3>
            <p className="text-muted-foreground">Programs will appear here once they are configured.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
