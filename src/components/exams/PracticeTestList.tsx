import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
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
  const tableName = examType === "KCPE" ? "kcpe_prep_modules" : "bece_prep_modules";
  const progressTable = examType === "KCPE" ? "kcpe_student_progress" : "bece_student_progress";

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
      
      let query = supabase
        .from(tableName)
        .select("id, topic, subject, difficulty_level, practice_questions")
        .eq("tenant_id", tenantId)
        .eq("is_active", true)
        .not("practice_questions", "is", null);

      if (subject && subject !== "all") {
        query = query.eq("subject", subject);
      }

      const { data, error } = await query;
      if (error) throw error;
      
      // Filter and validate questions
      return (data || [])
        .filter((m) => {
          if (!m.practice_questions || !Array.isArray(m.practice_questions)) return false;
          const validQuestions = (m.practice_questions as unknown[]).filter(isValidQuestion);
          return validQuestions.length > 0;
        })
        .map((m) => ({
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
      
      const { error } = await supabase
        .from(progressTable)
        .upsert({
          tenant_id: tenantId,
          student_id: studentId,
          module_id: activeTest.id,
          status: "completed",
          score,
          time_spent_minutes: Math.ceil(timeSpent / 60000),
          completed_at: new Date().toISOString()
        }, { onConflict: "student_id,module_id" });
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`${examType.toLowerCase()}-progress`] });
      toast.success("Test completed and results saved!");
    },
    onError: (error: Error) => {
      console.error("Error saving test results:", error);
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
        <CardContent className="py-8 text-center text-muted-foreground">
          Loading practice tests...
        </CardContent>
      </Card>
    );
  }

  // Error state
  if (isError) {
    return (
      <Card>
        <CardContent className="py-8">
          <Alert variant="destructive">
            <ErrorOutlineIcon className="h-4 w-4" />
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
        <CardHeader className="text-center">
          <CheckCircleIcon 
            className={`h-16 w-16 mx-auto ${testResults.score >= 50 ? "text-green-500" : "text-orange-500"}`} 
          />
          <CardTitle className="text-2xl">Test Complete!</CardTitle>
          <CardDescription>{activeTest.topic}</CardDescription>
        </CardHeader>
        <CardContent className="text-center space-y-4">
          <div className="text-5xl font-bold">{testResults.score}%</div>
          <p className="text-muted-foreground">
            You got {testResults.correctCount} out of {testResults.totalQuestions} questions correct
          </p>
          <div className="flex items-center justify-center gap-2 text-muted-foreground">
            <TimerIcon className="h-4 w-4" />
            <span>Time: {formatTime(elapsedTime)}</span>
          </div>
          <Badge variant={testResults.score >= 70 ? "default" : testResults.score >= 50 ? "secondary" : "destructive"}>
            {testResults.score >= 70 ? "Excellent" : testResults.score >= 50 ? "Good" : "Needs Improvement"}
          </Badge>
          <div className="pt-4">
            <Button onClick={exitTest}>Back to Tests</Button>
          </div>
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
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">{activeTest.topic}</CardTitle>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 text-muted-foreground bg-muted px-3 py-1 rounded-full">
                <TimerIcon className="h-4 w-4" />
                <span className="font-mono">{formatTime(elapsedTime)}</span>
              </div>
              <span className="text-sm text-muted-foreground">
                Question {currentQuestionIndex + 1} of {totalQuestions}
              </span>
            </div>
          </div>
          <Progress value={progress} className="mt-2" />
        </CardHeader>
        <CardContent className="space-y-6">
          <fieldset>
            <legend className="text-lg font-medium mb-4">{currentQuestion.question}</legend>
            
            <RadioGroup
              value={answers[currentQuestion.id]?.toString() || ""}
              onValueChange={(value) => selectAnswer(currentQuestion.id, parseInt(value))}
            >
              {currentQuestion.options.map((option, index) => (
                <div 
                  key={`${currentQuestion.id}-option-${index}`} 
                  className="flex items-center space-x-2 p-3 border rounded-lg hover:bg-muted/50 cursor-pointer"
                >
                  <RadioGroupItem 
                    value={index.toString()} 
                    id={`question-${currentQuestion.id}-option-${index}`} 
                  />
                  <Label 
                    htmlFor={`question-${currentQuestion.id}-option-${index}`} 
                    className="flex-1 cursor-pointer"
                  >
                    {option}
                  </Label>
                </div>
              ))}
            </RadioGroup>
          </fieldset>

          <div className="flex justify-between pt-4">
            <div className="flex gap-2">
              <Button variant="outline" onClick={exitTest}>
                Exit Test
              </Button>
              <Button 
                variant="outline"
                onClick={goToPreviousQuestion}
                disabled={isFirstQuestion}
                aria-label="Go to previous question"
              >
                <ChevronLeftIcon className="h-4 w-4 mr-1" />
                Previous
              </Button>
            </div>
            <Button 
              onClick={goToNextQuestion}
              disabled={!hasAnswered}
              aria-label={isLastQuestion ? "Submit test" : "Go to next question"}
            >
              {isLastQuestion ? (
                "Submit Test"
              ) : (
                <>Next <ChevronRightIcon className="h-4 w-4 ml-1" /></>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Tests list view (empty state)
  if (tests.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          No practice tests available yet. Tests will appear here when modules have practice questions.
        </CardContent>
      </Card>
    );
  }

  // Tests list view
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {tests.map((test) => (
        <Card key={test.id} className="overflow-hidden hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <Badge variant="outline" className="w-fit mb-2 capitalize">
              {test.subject.replace("_", " ")}
            </Badge>
            <CardTitle className="text-lg">{test.topic}</CardTitle>
            <CardDescription>
              {test.practice_questions.length} questions • {test.difficulty_level}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              onClick={() => startTest(test)} 
              className="w-full"
              aria-label={`Start ${test.topic} practice test`}
            >
              <PlayArrowIcon className="h-4 w-4 mr-2" />
              Start Test
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
