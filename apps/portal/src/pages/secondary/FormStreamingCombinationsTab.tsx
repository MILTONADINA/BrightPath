import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { type SubjectCombination } from '@/lib/api/institution';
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
              <Badge variant={getStreamColor(combo.stream_type)}>
                {combo.stream_type}
              </Badge>
            </Box>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {combo.compulsory_subjects && (
                <div>
                  <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', mb: 0.5 }}>Compulsory</Box>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                    {combo.compulsory_subjects.map((subject: string) => (
                      <Badge key={subject} variant="secondary" sx={{ fontSize: '0.75rem' }}>{subject}</Badge>
                    ))}
                  </Box>
                </div>
              )}
              {combo.elective_subjects && (
                <div>
                  <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', mb: 0.5 }}>Electives</Box>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                    {combo.elective_subjects.map((subject: string) => (
                      <Badge key={subject} variant="outline" sx={{ fontSize: '0.75rem' }}>{subject}</Badge>
                    ))}
                  </Box>
                </div>
              )}
            </Box>
          </CardContent>
        </Card>
      ))}
    </Box>
  );
}
