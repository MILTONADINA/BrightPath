/** Published and retired courses; status is said in words with an icon. */
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import DoNotDisturbOnIcon from '@mui/icons-material/DoNotDisturbOn';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import type { CourseView } from '@/lib/api/university/course-catalogue';

interface Props {
  courses: readonly CourseView[];
  mayDraft: boolean;
  mayPublish: boolean;
  busy: boolean;
  onNewVersion: (course: CourseView) => void;
  onRetire: (course: CourseView) => void;
}

export function CoursesTable({ courses, mayDraft, mayPublish, busy, onNewVersion, onRetire }: Props) {
  return (
    <Box sx={{ overflowX: 'auto' }}>
      <Table aria-label="Courses">
        <TableHead>
          <TableRow>
            {['Code', 'Name', 'Version', 'Credits', 'Status', 'Actions'].map((column) => (
              <TableCell key={column}>{column}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {courses.map((course) => {
            const live = course.state === 'published';
            return (
              <TableRow key={course.id}>
                <TableCell>{course.code}</TableCell>
                <TableCell>{course.name}</TableCell>
                <TableCell>v{course.version}</TableCell>
                <TableCell>{course.credits}</TableCell>
                <TableCell>
                  <Chip variant="outlined" label={live ? 'Published' : 'Retired'}
                    icon={live ? <CheckCircleIcon /> : <DoNotDisturbOnIcon />} />
                </TableCell>
                <TableCell>
                  {live && mayDraft && (
                    <Button onClick={() => onNewVersion(course)} disabled={busy} sx={{ minHeight: 48 }}
                      aria-label={`New version of ${course.code}`}>New version</Button>
                  )}
                  {live && mayPublish && (
                    <Button color="warning" onClick={() => onRetire(course)} disabled={busy}
                      sx={{ minHeight: 48 }} aria-label={`Retire ${course.code}`}>Retire</Button>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Box>
  );
}
