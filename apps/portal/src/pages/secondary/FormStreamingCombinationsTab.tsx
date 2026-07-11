import React, { useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { type SubjectCombination } from '@/lib/api/institution';
import { useSubjects } from '@/hooks/useSubjectCatalog';
import Box from "@mui/material/Box";

function getStreamColor(streamType?: string): "default" | "secondary" | "destructive" | "outline" | "success" | "warning" {
  const colors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = {
    science: 'secondary',
    arts: 'secondary',
    commerce: 'success',
    technical: 'warning'
  };
  return colors[streamType || ''] || 'outline';
}

export function FormStreamingCombinationsTab({ combinations }: { combinations?: SubjectCombination[] }) {
  const { data: subjects = [] } = useSubjects();
  const subjectNameById = useMemo(
    () => new Map(subjects.map((s) => [s.id, s.name])),
    [subjects]
  );

  if (combinations?.length === 0) {
    return (
      <Card>
        <CardContent sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>
          No subject combinations defined yet.
        </CardContent>
      </Card>
    );
  }

  return (
    <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' }, display: 'grid', gap: 2 }}>
      {combinations?.map((combo: SubjectCombination) => (
        <Card key={combo.id}>
          <CardHeader>
            <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
              <div>
                <CardTitle sx={{ fontSize: '1.125rem' }}>{combo.name}</CardTitle>
                <CardDescription>{combo.code}</CardDescription>
              </div>
              {combo.stream_type && (
                <Badge variant={getStreamColor(combo.stream_type)}>
                  {combo.stream_type}
                </Badge>
              )}
            </Box>
          </CardHeader>
          <CardContent>
            {combo.subjects && combo.subjects.length > 0 ? (
              <div>
                <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', mb: 0.5 }}>Subjects</Box>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                  {combo.subjects.map((subjectId: string) => (
                    <Badge key={subjectId} variant="secondary" sx={{ fontSize: '0.75rem' }}>
                      {subjectNameById.get(subjectId) ?? subjectId}
                    </Badge>
                  ))}
                </Box>
              </div>
            ) : (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>No subjects assigned.</Box>
            )}
          </CardContent>
        </Card>
      ))}
    </Box>
  );
}
