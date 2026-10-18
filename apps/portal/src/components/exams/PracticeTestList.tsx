import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchPracticeTests, submitPracticeTestResult } from "@/lib/api/exams";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import { Box } from "@mui/material";
import { prodConsole } from "@/lib/production-logger";
import { PracticeTestResultsView } from "./PracticeTestResultsView";
import { ActiveTestView } from "./ActiveTestView";

const QUERY_STALE_TIME = 5 * 60 * 1000;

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

  useEffect(() => {
    if (startTime && !showResults) {
      timerRef.current = setInterval(() => { setElapsedTime(Date.now() - startTime); }, 1000);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [startTime, showResults]);

  const { data: tests = [], isLoading, isError, error } = useQuery({
    queryKey: [`${examType.toLowerCase()}-practice-tests`, tenantId, subject],
    queryFn: async () => {
      if (!tenantId) return [];
      const data = await fetchPracticeTests(examType, subject);
      return data.filter((m) => {
        if (!m.practice_questions || !Array.isArray(m.practice_questions)) return false;
        return (m.practice_questions as unknown[]).filter(isValidQuestion).length > 0;
      }).map((m) => ({
        ...m,
        practice_questions: (m.practice_questions as unknown[]).filter(isValidQuestion) as Question[]
      })) as PracticeTest[];
    },
    enabled: !!tenantId,
    staleTime: QUERY_STALE_TIME,
    retry: 2
  });

  const submitResultMutation = useMutation({
    mutationFn: async ({ score, timeSpent }: { score: number; timeSpent: number }) => {
      if (!studentId || !activeTest || !tenantId) throw new Error("Missing required data for saving results");
      await submitPracticeTestResult({ examType, studentId, moduleId: activeTest.id, score, timeSpentMinutes: Math.ceil(timeSpent / 60000) });
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: [`${examType.toLowerCase()}-progress`] }); toast.success("Test completed and results saved!"); },
    onError: (error: Error) => { prodConsole.error("Error saving test results:", error); toast.error("Test completed, but failed to save results. Your score was calculated locally."); }
  });

  const currentQuestion = useMemo(() => activeTest?.practice_questions[currentQuestionIndex] || null, [activeTest, currentQuestionIndex]);
  const totalQuestions = useMemo(() => activeTest?.practice_questions.length || 0, [activeTest]);
  const progress = useMemo(() => totalQuestions ? ((currentQuestionIndex + 1) / totalQuestions) * 100 : 0, [currentQuestionIndex, totalQuestions]);

  const testResults = useMemo(() => {
    if (!activeTest || !showResults) return null;
    const questions = activeTest.practice_questions;
    const correctCount = questions.filter(q => answers[q.id] === q.correct_answer).length;
    return { correctCount, totalQuestions: questions.length, score: Math.round((correctCount / questions.length) * 100) };
  }, [activeTest, showResults, answers]);

  const startTest = useCallback((test: PracticeTest) => {
    setActiveTest(test); setCurrentQuestionIndex(0); setAnswers({}); setShowResults(false); setStartTime(Date.now()); setElapsedTime(0);
  }, []);

  const selectAnswer = useCallback((questionId: string, answerIndex: number) => {
    if (!currentQuestion || answerIndex < 0 || answerIndex >= currentQuestion.options.length) return;
    setAnswers(prev => ({ ...prev, [questionId]: answerIndex }));
  }, [currentQuestion]);

  const goToPreviousQuestion = useCallback(() => { if (currentQuestionIndex > 0) setCurrentQuestionIndex(prev => prev - 1); }, [currentQuestionIndex]);

  const submitTest = useCallback(() => {
    if (!activeTest) return;
    const questions = activeTest.practice_questions;
    const correctCount = questions.filter(q => answers[q.id] === q.correct_answer).length;
    const score = Math.round((correctCount / questions.length) * 100);
    const timeSpent = startTime ? Date.now() - startTime : 0;
    if (timerRef.current) clearInterval(timerRef.current);
    setShowResults(true);
    if (studentId) submitResultMutation.mutate({ score, timeSpent });
  }, [activeTest, answers, startTime, studentId, submitResultMutation]);

  const goToNextQuestion = useCallback(() => {
    if (!activeTest) return;
    if (currentQuestionIndex < activeTest.practice_questions.length - 1) setCurrentQuestionIndex(prev => prev + 1);
    else submitTest();
  }, [activeTest, currentQuestionIndex, submitTest]);

  const exitTest = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    setActiveTest(null); setShowResults(false); setAnswers({}); setCurrentQuestionIndex(0); setStartTime(null); setElapsedTime(0);
  }, []);

  if (isLoading) {
    return <Card><CardContent sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>Loading practice tests...</CardContent></Card>;
  }

  if (isError) {
    return <Card><CardContent sx={{ py: 4 }}><Alert variant="destructive"><ErrorOutlineIcon sx={{ height: 16, width: 16 }} /><AlertDescription>Failed to load practice tests: {error instanceof Error ? error.message : "Unknown error"}</AlertDescription></Alert></CardContent></Card>;
  }

  if (activeTest && showResults && testResults) {
    return <PracticeTestResultsView topic={activeTest.topic} results={testResults} elapsedTime={elapsedTime} formatTime={formatTime} onExit={exitTest} />;
  }

  if (activeTest && currentQuestion) {
    return <ActiveTestView topic={activeTest.topic} currentQuestion={currentQuestion} currentQuestionIndex={currentQuestionIndex} totalQuestions={totalQuestions} progress={progress} elapsedTime={elapsedTime} formatTime={formatTime} answers={answers} onSelectAnswer={selectAnswer} onPrevious={goToPreviousQuestion} onNext={goToNextQuestion} onExit={exitTest} />;
  }

  if (tests.length === 0) {
    return <Card><CardContent sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>No practice tests available yet. Tests will appear here when modules have practice questions.</CardContent></Card>;
  }

  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { lg: 'repeat(3, 1fr)' } }}>
      {tests.map((test) => (
        <Card key={test.id} sx={{ overflow: 'hidden', transition: 'box-shadow 150ms', '&:hover': { boxShadow: 3 } }}>
          <CardHeader sx={{ pb: 1 }}>
            <Badge variant="outline" sx={{ width: 'fit-content', mb: 1, textTransform: 'capitalize' }}>{test.subject.replace("_", " ")}</Badge>
            <CardTitle sx={{ fontSize: '1.125rem' }}>{test.topic}</CardTitle>
            <CardDescription>{test.practice_questions.length} questions • {test.difficulty_level}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => startTest(test)} sx={{ width: '100%' }} aria-label={`Start ${test.topic} practice test`}>
              <PlayArrowIcon sx={{ height: 16, width: 16, mr: 1 }} />Start Test
            </Button>
          </CardContent>
        </Card>
      ))}
    </Box>
  );
}
