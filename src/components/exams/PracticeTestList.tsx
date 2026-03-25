import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchPracticeTests, submitPracticeTestResult, type PracticeQuestion } from "@/lib/api/exams";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import TimerIcon from "@mui/icons-material/Timer";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import { Box } from "@mui/material";
import { prodConsole } from "@/lib/production-logger";

// Constants
const QUERY_STALE_TIME = 5 * 60 * 1000; // 5 minutes

interface Question {
  id: string;
  question: string;
  options: string[];
  correct_answer: number;
}

interface PracticeTest {
  id: string;
  topic: string;
  subject: string;
  difficulty_level: string;
  practice_questions: Question[];
}

interface PracticeTestListProps {
  examType: "KCPE" | "BECE";
  subject?: string;
  studentId?: string;
}

// Validate that practice_questions has expected structure
function isValidQuestion(q: unknown): q is Question {
  if (!q || typeof q !== 'object') return false;
  const question = q as Record<string, unknown>;
  return (
    typeof question.id === 'string' &&
    typeof question.question === 'string' &&
    Array.isArray(question.options) &&
    question.options.every(opt => typeof opt === 'string') &&
    typeof question.correct_answer === 'number' &&
    question.correct_answer >= 0 &&
    question.correct_answer < (question.options as string[]).length
  );
}

function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export function PracticeTestList({ examType, subject, studentId }: PracticeTestListProps) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [activeTest, setActiveTest] = useState<PracticeTest | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [showResults, setShowResults] = useState(false);
  const [startTime, setStartTime] = useState<number | null>(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const tenantId = profile?.tenant_id;

  // Timer effect
  useEffect(() => {
    if (startTime && !showResults) {
      timerRef.current = setInterval(() => {
        setElapsedTime(Date.now() - startTime);
      }, 1000);
    }
    
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [startTime, showResults]);

  // Query: Fetch practice tests
  const { data: tests = [], isLoading, isError, error } = useQuery({
    queryKey: [`${examType.toLowerCase()}-practice-tests`, tenantId, subject],
    queryFn: async () => {
      if (!tenantId) return [];
      const data = await fetchPracticeTests(examType, subject);
      return data.filter((m) => {
        if (!m.practice_questions || !Array.isArray(m.practice_questions)) return false;
        const validQuestions = (m.practice_questions as unknown[]).filter(isValidQuestion);
        return validQuestions.length > 0;
      }).map((m) => ({
        ...m,
        practice_questions: (m.practice_questions as unknown[]).filter(isValidQuestion) as Question[]
      })) as PracticeTest[];
    },
    enabled: !!tenantId,
    staleTime: QUERY_STALE_TIME,
    retry: 2
  });

  // Mutation: Submit test results
  const submitResultMutation = useMutation({
    mutationFn: async ({ score, timeSpent }: { score: number; timeSpent: number }) => {
      if (!studentId || !activeTest || !tenantId) {
        throw new Error("Missing required data for saving results");
      }
      
      await submitPracticeTestResult({
        examType,
        studentId,
        moduleId: activeTest.id,
        score,
        timeSpentMinutes: Math.ceil(timeSpent / 60000),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`${examType.toLowerCase()}-progress`] });
      toast.success("Test completed and results saved!");
    },
    onError: (error: Error) => {
      prodConsole.error("Error saving test results:", error);
      toast.error("Test completed, but failed to save results. Your score was calculated locally.");
    }
  });

  // Memoized computed values
  const currentQuestion = useMemo(() => {
    if (!activeTest) return null;
    return activeTest.practice_questions[currentQuestionIndex] || null;
  }, [activeTest, currentQuestionIndex]);

  const totalQuestions = useMemo(() => {
    return activeTest?.practice_questions.length || 0;
  }, [activeTest]);

  const progress = useMemo(() => {
    if (!totalQuestions) return 0;
    return ((currentQuestionIndex + 1) / totalQuestions) * 100;
  }, [currentQuestionIndex, totalQuestions]);

  const testResults = useMemo(() => {
    if (!activeTest || !showResults) return null;
    
    const questions = activeTest.practice_questions;
    const correctCount = questions.filter(q => answers[q.id] === q.correct_answer).length;
    const score = Math.round((correctCount / questions.length) * 100);
    
    return { correctCount, totalQuestions: questions.length, score };
  }, [activeTest, showResults, answers]);

  // Handlers
  const startTest = useCallback((test: PracticeTest) => {
    setActiveTest(test);
    setCurrentQuestionIndex(0);
    setAnswers({});
    setShowResults(false);
    setStartTime(Date.now());
    setElapsedTime(0);
  }, []);

  const selectAnswer = useCallback((questionId: string, answerIndex: number) => {
    // Validate answer index is within bounds
    if (!currentQuestion) return;
    if (answerIndex < 0 || answerIndex >= currentQuestion.options.length) return;
    
    setAnswers(prev => ({ ...prev, [questionId]: answerIndex }));
  }, [currentQuestion]);

  const goToPreviousQuestion = useCallback(() => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(prev => prev - 1);
    }
  }, [currentQuestionIndex]);

  const submitTest = useCallback(() => {
    if (!activeTest) return;
    
    const questions = activeTest.practice_questions;
    const correctCount = questions.filter(q => answers[q.id] === q.correct_answer).length;
    const score = Math.round((correctCount / questions.length) * 100);
    const timeSpent = startTime ? Date.now() - startTime : 0;
    
    // Stop timer
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    
    setShowResults(true);
    
    if (studentId) {
      submitResultMutation.mutate({ score, timeSpent });
    }
  }, [activeTest, answers, startTime, studentId, submitResultMutation]);

  const goToNextQuestion = useCallback(() => {
    if (!activeTest) return;
    
    if (currentQuestionIndex < activeTest.practice_questions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
    } else {
      // Submit test
      submitTest();
    }
  }, [activeTest, currentQuestionIndex, submitTest]);

  const exitTest = useCallback(() => {
    // Stop timer
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    
    setActiveTest(null);
    setShowResults(false);
    setAnswers({});
    setCurrentQuestionIndex(0);
    setStartTime(null);
    setElapsedTime(0);
  }, []);

  // Loading state
  if (isLoading) {
    return (
      <Card>
        <CardContent sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>
          Loading practice tests...
        </CardContent>
      </Card>
    );
  }

  // Error state
  if (isError) {
    return (
      <Card>
        <CardContent sx={{ py: 4 }}>
          <Alert variant="destructive">
            <ErrorOutlineIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              Failed to load practice tests: {error instanceof Error ? error.message : "Unknown error"}
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  // Results view
  if (activeTest && showResults && testResults) {
    return (
      <Card>
        <CardHeader sx={{ textAlign: 'center' }}>
          <CheckCircleIcon 
            sx={{ height: 64, width: 64, mx: 'auto', color: testResults.score >= 50 ? 'success.main' : 'warning.main' }}
          />
          <CardTitle sx={{ fontSize: '1.5rem' }}>Test Complete!</CardTitle>
          <CardDescription>{activeTest.topic}</CardDescription>
        </CardHeader>
        <CardContent sx={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ fontSize: '3rem', fontWeight: 700 }}>{testResults.score}%</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            You got {testResults.correctCount} out of {testResults.totalQuestions} questions correct
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1, color: 'text.secondary' }}>
            <TimerIcon sx={{ height: 16, width: 16 }} />
            <span>Time: {formatTime(elapsedTime)}</span>
          </Box>
          <Badge variant={testResults.score >= 70 ? "default" : testResults.score >= 50 ? "secondary" : "destructive"}>
            {testResults.score >= 70 ? "Excellent" : testResults.score >= 50 ? "Good" : "Needs Improvement"}
          </Badge>
          <Box sx={{ pt: 2 }}>
            <Button onClick={exitTest}>Back to Tests</Button>
          </Box>
        </CardContent>
      </Card>
    );
  }

  // Active test view
  if (activeTest && currentQuestion) {
    const isFirstQuestion = currentQuestionIndex === 0;
    const isLastQuestion = currentQuestionIndex === totalQuestions - 1;
    const hasAnswered = answers[currentQuestion.id] !== undefined;

    return (
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <CardTitle sx={{ fontSize: '1.125rem' }}>{activeTest.topic}</CardTitle>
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
            <legend sx={{ fontSize: '1.125rem', fontWeight: 500, mb: 2 }}>{currentQuestion.question}</legend>
            
            <RadioGroup
              value={answers[currentQuestion.id]?.toString() || ""}
              onValueChange={(value) => selectAnswer(currentQuestion.id, parseInt(value))}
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
              <Button variant="outline" onClick={exitTest}>
                Exit Test
              </Button>
              <Button 
                variant="outline"
                onClick={goToPreviousQuestion}
                disabled={isFirstQuestion}
                aria-label="Go to previous question"
              >
                <ChevronLeftIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                Previous
              </Button>
            </Box>
            <Button 
              onClick={goToNextQuestion}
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

  // Tests list view (empty state)
  if (tests.length === 0) {
    return (
      <Card>
        <CardContent sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>
          No practice tests available yet. Tests will appear here when modules have practice questions.
        </CardContent>
      </Card>
    );
  }

  // Tests list view
  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { lg: 'repeat(3, 1fr)' } }}>
      {tests.map((test) => (
        <Card key={test.id} sx={{ overflow: 'hidden', transition: 'box-shadow 150ms', '&:hover': { boxShadow: 3 } }}>
          <CardHeader sx={{ pb: 1 }}>
            <Badge variant="outline" sx={{ width: 'fit-content', mb: 1, textTransform: 'capitalize' }}>
              {test.subject.replace("_", " ")}
            </Badge>
            <CardTitle sx={{ fontSize: '1.125rem' }}>{test.topic}</CardTitle>
            <CardDescription>
              {test.practice_questions.length} questions • {test.difficulty_level}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              onClick={() => startTest(test)} 
              sx={{ width: '100%' }}
              aria-label={`Start ${test.topic} practice test`}
            >
              <PlayArrowIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Start Test
            </Button>
          </CardContent>
        </Card>
      ))}
    </Box>
  );
}
