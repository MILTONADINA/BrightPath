/**
 * The class the chosen cohort is linked to (feature 96 FR-013.d). "Not linked"
 * is said only once every link has been read.
 */
import { Alert, Button, Typography } from '@mui/material';
import { useSectionLinks } from '../enrolment/useSectionLinks';

export function CohortClass({ cohortId, school, online }: { cohortId: string; school: string; online: boolean }) {
  const links = useSectionLinks(school, online);
  const published = links.data?.pages
    .flatMap((page) => page.data)
    .find((link) => link.cohort_version_id === cohortId && link.status === 'published');

  if (published) {
    return <Typography>Class: {published.class_section_name ?? 'a removed section'}</Typography>;
  }
  if (links.isError) return <Alert severity="error">The class of this cohort could not be loaded.</Alert>;
  if (!links.isSuccess) return null;
  if (links.hasNextPage) {
    return (
      <Button onClick={() => void links.fetchNextPage()} disabled={links.isFetchingNextPage} sx={{ minHeight: 48 }}>
        Read more links to find the class
      </Button>
    );
  }
  return <Alert severity="info">This cohort is not linked to a class, so its learners are on no class roster.</Alert>;
}
