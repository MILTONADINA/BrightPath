import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import Box from "@mui/material/Box";
import { TableCell } from "@mui/material";

export function ReportCardTemplatePreview() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Report Card Template</CardTitle>
        <CardDescription>Preview of the report card layout</CardDescription>
      </CardHeader>
      <CardContent>
        <Box sx={{ bgcolor: 'action.hover', border: 1, borderColor: 'divider', borderRadius: 1, p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box component="h3" sx={{ fontSize: '1.25rem', fontWeight: 700 }}>School Name</Box>
            <Box component="p" sx={{ fontSize: '0.875rem' }}>Student Report Card - Term [X] 2024</Box>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2, fontSize: '0.875rem' }}>
            <div>
              <Box component="p" sx={{ color: 'text.secondary' }}>Student Name:</Box>
              <Box component="p" sx={{ fontWeight: 500 }}>[Student Name]</Box>
            </div>
            <div>
              <Box component="p" sx={{ color: 'text.secondary' }}>Admission No:</Box>
              <Box component="p" sx={{ fontWeight: 500 }}>[Number]</Box>
            </div>
            <div>
              <Box component="p" sx={{ color: 'text.secondary' }}>Class:</Box>
              <Box component="p" sx={{ fontWeight: 500 }}>[Class Section]</Box>
            </div>
            <div>
              <Box component="p" sx={{ color: 'text.secondary' }}>Term:</Box>
              <Box component="p" sx={{ fontWeight: 500 }}>[Term Name]</Box>
            </div>
          </Box>

          <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 2 }}>
            <Box component="h4" sx={{ fontWeight: 600, mb: 1 }}>Academic Performance</Box>
            <Box component="table" sx={{ width: '100%', fontSize: '0.875rem' }}>
              <thead>
                <Box component="tr" sx={{ borderBottom: 1, borderColor: 'divider' }}>
                  <TableCell component="th" sx={{ textAlign: 'left', py: 1 }}>Subject</TableCell>
                  <TableCell component="th" sx={{ textAlign: 'center' }}>Score</TableCell>
                  <TableCell component="th" sx={{ textAlign: 'center' }}>Grade</TableCell>
                </Box>
              </thead>
              <tbody>
                <Box component="tr" sx={{ borderBottom: 1, borderColor: 'divider' }}>
                  <TableCell sx={{ py: 1 }}>Mathematics</TableCell>
                  <TableCell sx={{ textAlign: 'center' }}>85</TableCell>
                  <TableCell sx={{ textAlign: 'center' }}>A</TableCell>
                </Box>
                <tr>
                  <TableCell sx={{ py: 1 }}>Science</TableCell>
                  <TableCell sx={{ textAlign: 'center' }}>78</TableCell>
                  <TableCell sx={{ textAlign: 'center' }}>B+</TableCell>
                </tr>
              </tbody>
            </Box>
          </Box>

          <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
            <div>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Attendance:</Box>
              <Box component="p" sx={{ fontSize: '0.875rem' }}>95% (19/20 days)</Box>
            </div>
            <div>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Teacher Comments:
              </Box>
              <Box component="p" sx={{ fontSize: '0.875rem', fontStyle: 'italic' }}>[Teacher remarks]</Box>
            </div>
            <div>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Principal Signature:
              </Box>
              <Box component="p" sx={{ fontSize: '0.875rem' }}>_________________</Box>
            </div>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
