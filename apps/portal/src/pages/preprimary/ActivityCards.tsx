import CameraAltIcon from "@mui/icons-material/CameraAlt";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import PaletteIcon from "@mui/icons-material/Palette";
import PeopleIcon from "@mui/icons-material/People";
import TimelineIcon from "@mui/icons-material/Timeline";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { type ActivityAssessment as ActivityAssessmentType } from '@/lib/api/institution';
import Box from "@mui/material/Box";

const activityIconMap: Record<string, typeof AutoAwesomeIcon> = {
  play: PeopleIcon,
  art: PaletteIcon,
  sensory: TimelineIcon,
  social: PeopleIcon,
  cognitive: AutoAwesomeIcon,
  language: TimelineIcon,
};

function getEngagementColor(level: string) {
  switch (level) {
    case 'high': return 'bg-green-100 text-green-800';
    case 'moderate': return 'bg-yellow-100 text-yellow-800';
    case 'low': return 'bg-orange-100 text-orange-800';
    default: return 'bg-gray-100 text-gray-800';
  }
}

function getActivityIcon(type: string) {
  const Icon = activityIconMap[type] || AutoAwesomeIcon;
  return <Icon sx={{ height: 16, width: 16 }} />;
}

interface ActivityCardsProps {
  assessments: ActivityAssessmentType[] | undefined;
  isLoading: boolean;
}

export function ActivityCards({ assessments, isLoading }: ActivityCardsProps) {
  if (isLoading) {
    return <Box sx={{ textAlign: 'center', py: 4 }}>Loading assessments...</Box>;
  }

  if (!assessments || assessments.length === 0) {
    return (
      <Card>
        <CardContent sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>
          No activity assessments found. Click "Record Activity" to add one.
        </CardContent>
      </Card>
    );
  }

  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', md: 'repeat(2, 1fr)' }, gap: 2 }}>
      {assessments.map((activity: ActivityAssessmentType) => (
        <Card key={activity.id} sx={{ overflow: 'hidden' }}>
          <CardHeader sx={{ pb: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                {getActivityIcon(activity.activity_type)}
                <CardTitle sx={{ fontSize: '1.125rem' }}>{activity.activity_name}</CardTitle>
              </Box>
              <Badge className={getEngagementColor(activity.engagement_level)}>
                {activity.engagement_level} engagement
              </Badge>
            </Box>
            <CardDescription>
              {activity.student?.first_name} {activity.student?.last_name} • {format(new Date(activity.assessment_date), 'MMM d, yyyy')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {activity.skill_demonstrated?.length > 0 && (
                <div>
                  <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', mb: 0.5 }}>Skills Demonstrated</Box>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                    {activity.skill_demonstrated.map((skill: string) => (
                      <Badge key={skill} variant="secondary" sx={{ fontSize: '0.75rem' }}>{skill}</Badge>
                    ))}
                  </Box>
                </div>
              )}
              {activity.observations && (
                <div>
                  <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', mb: 0.5 }}>Observations</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem' }}>{activity.observations}</Box>
                </div>
              )}
              <Box sx={{ display: 'flex', gap: 1, pt: 1 }}>
                <Button variant="outline" size="sm" sx={{ flex: 1 }}>
                  <CameraAltIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                  Add Photo
                </Button>
                <Button variant="outline" size="sm" sx={{ flex: 1 }}>
                  Edit
                </Button>
              </Box>
            </Box>
          </CardContent>
        </Card>
      ))}
    </Box>
  );
}
