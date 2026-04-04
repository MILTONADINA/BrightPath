import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Box from "@mui/material/Box";

interface AssessmentWorkflowCommentsProps {
  hodComments?: string | null;
  examComments?: string | null;
  releaseComments?: string | null;
}

export function AssessmentWorkflowComments({
  hodComments,
  examComments,
  releaseComments,
}: AssessmentWorkflowCommentsProps) {
  if (!hodComments && !examComments && !releaseComments) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Workflow Comments</CardTitle>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {hodComments && (
          <div>
            <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              HOD Comments
            </Box>
            <Box component="p" sx={{ mt: 0.5 }}>{hodComments}</Box>
          </div>
        )}
        {examComments && (
          <div>
            <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Exam Officer Comments
            </Box>
            <Box component="p" sx={{ mt: 0.5 }}>{examComments}</Box>
          </div>
        )}
        {releaseComments && (
          <div>
            <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Release Comments
            </Box>
            <Box component="p" sx={{ mt: 0.5 }}>{releaseComments}</Box>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
