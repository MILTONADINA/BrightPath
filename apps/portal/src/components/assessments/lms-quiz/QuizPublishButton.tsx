import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { publishBlockers, type SessionQuiz } from './quiz-session-state';

interface QuizPublishButtonProps {
  state: SessionQuiz;
}

/**
 * Publish control. Publication belongs to BPB-LMS-QUIZ-JOURNEY and is not
 * enabled here, so the button is always disabled (deny by default) and makes
 * no request; the failing reasons are listed and tied to it by
 * aria-describedby.
 */
export default function QuizPublishButton({ state }: QuizPublishButtonProps) {
  const reasons = publishBlockers(state);
  const listId = `quiz-publish-reasons-${state.quiz.id}`;
  return (
    <Box component="section" aria-label="Publish" sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Box>
        <Button variant="contained" disabled aria-describedby={listId} sx={{ minHeight: 48 }}>
          Publish
        </Button>
      </Box>
      <Typography component="p" sx={{ fontWeight: 600 }}>
        Publish is unavailable because:
      </Typography>
      <Box component="ul" id={listId} sx={{ m: 0 }}>
        {reasons.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </Box>
    </Box>
  );
}
