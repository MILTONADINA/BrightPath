import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import TimerIcon from "@mui/icons-material/Timer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Box } from "@mui/material";

interface Question {
  id: string;
  question: string;
  options: string[];
  correct_answer: number;
}

interface ActiveTestViewProps {
  topic: string;
  currentQuestion: Question;
  currentQuestionIndex: number;
  totalQuestions: number;
  progress: number;
  elapsedTime: number;
  formatTime: (ms: number) => string;
  answers: Record<string, number>;
  onSelectAnswer: (questionId: string, answerIndex: number) => void;
  onPrevious: () => void;
  onNext: () => void;
  onExit: () => void;
}

export function ActiveTestView({
  topic,
  currentQuestion,
  currentQuestionIndex,
  totalQuestions,
  progress,
  elapsedTime,
  formatTime,
  answers,
  onSelectAnswer,
  onPrevious,
  onNext,
  onExit,
}: ActiveTestViewProps) {
  const isFirstQuestion = currentQuestionIndex === 0;
  const isLastQuestion = currentQuestionIndex === totalQuestions - 1;
  const hasAnswered = answers[currentQuestion.id] !== undefined;

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <CardTitle sx={{ fontSize: '1.125rem' }}>{topic}</CardTitle>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary', bgcolor: 'grey.100', px: 1.5, py: 0.5, borderRadius: '50%' }}>
              <TimerIcon sx={{ height: 16, width: 16 }} />
              <Box component="span" sx={{ fontFamily: 'monospace' }}>{formatTime(elapsedTime)}</Box>
            </Box>
            <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Question {currentQuestionIndex + 1} of {totalQuestions}
            </Box>
          </Box>
        </Box>
        <Progress value={progress} sx={{ mt: 1 }} />
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <fieldset>
          <Box component="legend" sx={{ fontSize: '1.125rem', fontWeight: 500, mb: 2 }}>{currentQuestion.question}</Box>

          <RadioGroup
            value={answers[currentQuestion.id]?.toString() || ""}
            onValueChange={(value) => onSelectAnswer(currentQuestion.id, parseInt(value))}
          >
            {currentQuestion.options.map((option, index) => (
              <Box
                key={`${currentQuestion.id}-option-${index}`}
                sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1, p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2, cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}
              >
                <RadioGroupItem
                  value={index.toString()}
                  id={`question-${currentQuestion.id}-option-${index}`}
                />
                <Label
                  htmlFor={`question-${currentQuestion.id}-option-${index}`}
                  sx={{ flex: 1, cursor: 'pointer' }}
                >
                  {option}
                </Label>
              </Box>
            ))}
          </RadioGroup>
        </fieldset>

        <Box sx={{ display: 'flex', justifyContent: 'space-between', pt: 2 }}>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button variant="outline" onClick={onExit}>
              Exit Test
            </Button>
            <Button
              variant="outline"
              onClick={onPrevious}
              disabled={isFirstQuestion}
              aria-label="Go to previous question"
            >
              <ChevronLeftIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
              Previous
            </Button>
          </Box>
          <Button
            onClick={onNext}
            disabled={!hasAnswered}
            aria-label={isLastQuestion ? "Submit test" : "Go to next question"}
          >
            {isLastQuestion ? (
              "Submit Test"
            ) : (
              <>Next <ChevronRightIcon sx={{ height: 16, width: 16, ml: 0.5 }} /></>
            )}
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}
