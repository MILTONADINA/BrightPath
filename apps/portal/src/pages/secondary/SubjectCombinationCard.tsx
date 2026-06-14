import PeopleIcon from "@mui/icons-material/People";
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import Box from "@mui/material/Box";

interface SubjectCombination {
  id?: string;
  name: string;
  code: string;
  stream: string;
  compulsory_subjects?: string[];
  elective_subjects?: string[];
  student_count?: number;
}

interface SubjectCombinationCardProps {
  combo: SubjectCombination;
  getStreamColor: (stream: string) => string;
}

export function SubjectCombinationCard({ combo, getStreamColor }: SubjectCombinationCardProps) {
  return (
    <Card key={combo.id || combo.code} sx={{ overflow: 'hidden' }}>
      <Box sx={{ bgcolor: getStreamColor(combo.stream as string), p: 1.5, color: 'common.white' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box component="h3" sx={{ fontWeight: 700 }}>{combo.name}</Box>
          <Badge variant="secondary">
            {combo.code}
          </Badge>
        </Box>
      </Box>
      <CardContent sx={{ pt: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {combo.compulsory_subjects && (
            <div>
              <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', mb: 0.5 }}>Compulsory Subjects</Box>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                {(Array.isArray(combo.compulsory_subjects) ? combo.compulsory_subjects : []).map((subject: string) => (
                  <Badge key={subject} variant="outline" sx={{ fontSize: '0.75rem' }}>{subject}</Badge>
                ))}
              </Box>
            </div>
          )}
          {combo.elective_subjects && (
            <div>
              <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', mb: 0.5 }}>Elective Subjects</Box>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                {(Array.isArray(combo.elective_subjects) ? combo.elective_subjects : []).map((subject: string) => (
                  <Badge key={subject} variant="secondary" sx={{ fontSize: '0.75rem' }}>{subject}</Badge>
                ))}
              </Box>
            </div>
          )}
          <Box sx={{ pt: 1.5, borderTop: 1, borderColor: 'divider', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontSize: '0.875rem', color: 'text.secondary' }}>
              <PeopleIcon sx={{ height: 16, width: 16 }} />
              {combo.student_count || 0} students
            </Box>
            <Button variant="ghost" size="sm" disabled title="Student roster view coming soon" aria-label="View Students (coming soon)">View Students</Button>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
