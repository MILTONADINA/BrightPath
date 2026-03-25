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
import Box from "@mui/material/Box";

interface Program { id: string; name: string; code: string; level: string; duration_years?: number; total_credits?: number; department?: string; description?: string; }

export default function ProgramCatalog() {
  const { t } = useTranslation('pages');
  const { data: programs, isLoading, error: programsError } = usePrograms();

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
  const typedPrograms = (programs || []) as unknown as Program[];
  const levels = Array.from(new Set(typedPrograms.map(p => p.level).filter(Boolean)));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Program Catalog" description="Browse available academic programs" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Programs</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedPrograms.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Program Levels</CardTitle>
            <MenuBookIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{levels.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Departments</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{new Set(typedPrograms.map(p => p.department).filter(Boolean)).size}</Box></CardContent>
        </Card>
      </Box>

      {typedPrograms.length > 0 ? (
        <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
          {typedPrograms.map((program) => (
            <Card key={program.id} className="hover:shadow-lg transition-shadow">
              <CardHeader>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Badge variant="outline">{program.code}</Badge>
                  {program.level && <Badge>{program.level}</Badge>}
                </Box>
                <CardTitle sx={{ mt: 1 }}>{program.name}</CardTitle>
                {program.department && <CardDescription>{program.department}</CardDescription>}
              </CardHeader>
              <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {program.description && <Box component="p" className="line-clamp-2" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{program.description}</Box>}
                <Box sx={{ display: 'flex', gap: 2, fontSize: '0.875rem', color: 'text.secondary' }}>
                  {program.duration_years && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}><AccessTimeIcon sx={{ height: 16, width: 16 }} />{program.duration_years} years</Box>
                  )}
                  {program.total_credits && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}><MenuBookIcon sx={{ height: 16, width: 16 }} />{program.total_credits} credits</Box>
                  )}
                </Box>
              </CardContent>
            </Card>
          ))}
        </Box>
      ) : (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <SchoolIcon sx={{ height: 64, width: 64, mx: 'auto', mb: 2, color: 'text.secondary', opacity: 0.3 }} />
            <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>No Programs Available</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>Programs will appear here once they are configured.</Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
