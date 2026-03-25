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
import Box from "@mui/material/Box";

interface GradeLevel { id: string; name: string; code: string; level: number; education_level?: string; }

export default function GradeLevelsManager() {
  const { t } = useTranslation('pages');
  const { gradeLevels, isLoading, error } = useGradeLevels();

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
  const typedLevels = (gradeLevels || []) as GradeLevel[];
  const byEducation = typedLevels.reduce((acc, lvl) => { 
    const key = lvl.education_level || "Other"; 
    acc[key] = (acc[key] || 0) + 1; 
    return acc; 
  }, {} as Record<string, number>);
  const educationLevels = Object.keys(byEducation);

  const levelColors: Record<string, string> = { primary: "bg-blue-100 text-blue-800", secondary: "bg-green-100 text-green-800", tertiary: "bg-purple-100 text-purple-800" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Grade Levels Manager" description="View and manage academic grade levels" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Levels</CardTitle>
            <FormatListNumberedIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedLevels.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Education Types</CardTitle>
            <CategoryIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{educationLevels.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Primary</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{byEducation["primary"] || 0}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Secondary</CardTitle>
            <LayersIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{byEducation["secondary"] || 0}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Grade Levels</CardTitle><CardDescription>{typedLevels.length} levels</CardDescription></CardHeader>
        <CardContent>
          {typedLevels.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Code</TableHead><TableHead sx={{ textAlign: 'center' }}>Level</TableHead><TableHead sx={{ textAlign: 'center' }}>Education Type</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedLevels.sort((a, b) => a.level - b.level).map((lvl) => (
                  <TableRow key={lvl.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{lvl.name}</TableCell>
                    <TableCell><Badge variant="outline">{lvl.code}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center', fontWeight: 700 }}>{lvl.level}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge className={levelColors[lvl.education_level?.toLowerCase() || ""] || ""}>{lvl.education_level || "Other"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><SchoolIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No grade levels</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
