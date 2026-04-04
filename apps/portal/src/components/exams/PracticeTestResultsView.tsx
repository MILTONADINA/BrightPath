import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import TimerIcon from "@mui/icons-material/Timer";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Box } from "@mui/material";

interface TestResults {
  correctCount: number;
  totalQuestions: number;
  score: number;
}

interface PracticeTestResultsViewProps {
  topic: string;
  results: TestResults;
  elapsedTime: number;
  formatTime: (ms: number) => string;
  onExit: () => void;
}

export function PracticeTestResultsView({
  topic,
  results,
  elapsedTime,
  formatTime,
  onExit,
}: PracticeTestResultsViewProps) {
  return (
    <Card>
      <CardHeader sx={{ textAlign: 'center' }}>
        <CheckCircleIcon
          sx={{ height: 64, width: 64, mx: 'auto', color: results.score >= 50 ? 'success.main' : 'warning.main' }}
        />
        <CardTitle sx={{ fontSize: '1.5rem' }}>Test Complete!</CardTitle>
        <CardDescription>{topic}</CardDescription>
      </CardHeader>
      <CardContent sx={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ fontSize: '3rem', fontWeight: 700 }}>{results.score}%</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          You got {results.correctCount} out of {results.totalQuestions} questions correct
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1, color: 'text.secondary' }}>
          <TimerIcon sx={{ height: 16, width: 16 }} />
          <span>Time: {formatTime(elapsedTime)}</span>
        </Box>
        <Badge variant={results.score >= 70 ? "default" : results.score >= 50 ? "secondary" : "destructive"}>
          {results.score >= 70 ? "Excellent" : results.score >= 50 ? "Good" : "Needs Improvement"}
        </Badge>
        <Box sx={{ pt: 2 }}>
          <Button onClick={onExit}>Back to Tests</Button>
        </Box>
      </CardContent>
    </Card>
  );
}
