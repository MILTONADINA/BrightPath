/**
 * AI Tools Page
 * AI-powered message drafts, homework generation, translation
 */

import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import TranslateIcon from "@mui/icons-material/Translate";
import AssignmentIcon from "@mui/icons-material/Assignment";
import MessageIcon from "@mui/icons-material/Message";
import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAISettings, useAIMessageDraft, useAIHomeworkCreator, useAITranslation, SUPPORTED_LANGUAGES } from "@/hooks/useAI";

import Box from "@mui/material/Box";

export default function AIToolsPage() {
  const {
    capabilities,
    isAIEnabled,
    isLoading: settingsLoading,
    error: settingsError,
    refetch: refetchSettings,
  } = useAISettings();
  const { suggestMessage, isLoading: msgLoading, suggestion } = useAIMessageDraft();
  const { generateHomework, isLoading: hwLoading, homework } = useAIHomeworkCreator();
  const { translate, isLoading: transLoading, translation } = useAITranslation();

  const [msgContext, setMsgContext] = useState("");
  const [msgRecipient, setMsgRecipient] = useState<"parent" | "student" | "staff">("parent");
  const [msgType, setMsgType] = useState<"announcement" | "reminder" | "notification" | "feedback">("announcement");

  const [hwSubject, setHwSubject] = useState("");
  const [hwTopic, setHwTopic] = useState("");
  const [hwGrade, setHwGrade] = useState("");
  const [hwDifficulty, setHwDifficulty] = useState<"easy" | "medium" | "hard">("medium");

  const [transText, setTransText] = useState("");
  const [transFrom, setTransFrom] = useState<"en" | "fr" | "sw">("en");
  const [transTo, setTransTo] = useState<"en" | "fr" | "sw">("sw");

  if (settingsLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress /></Box>;
  }

  if (settingsError || !capabilities) {
    return (
      <ErrorState
        error={settingsError ?? new Error("AI capability status is unavailable")}
        title="AI tools unavailable"
        message="BrightPath could not confirm which AI tools your institution has enabled. Retry before using a paid AI action."
        retry={() => void refetchSettings()}
      />
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="AI Tools" description="AI-powered assistants for education" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>AI Status</CardTitle>
            <AutoAwesomeIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: isAIEnabled ? 'success.main' : 'text.disabled' }}>{isAIEnabled ? "Enabled" : "Disabled"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Messages</CardTitle>
            <MessageIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{capabilities.messageSuggestions ? (suggestion ? "Ready" : "Enabled") : "Disabled"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Homework</CardTitle>
            <AssignmentIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{capabilities.homeworkGeneration ? (homework ? `${homework.questions?.length || 0} Q` : "Enabled") : "Disabled"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Translation</CardTitle>
            <TranslateIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{capabilities.translation ? (translation ? "Done" : "Enabled") : "Disabled"}</Box></CardContent>
        </Card>
      </Box>

      <Tabs
        defaultValue={capabilities.messageSuggestions
          ? "message"
          : capabilities.homeworkGeneration
            ? "homework"
            : "translate"}
        sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
      >
        <TabsList><TabsTrigger value="message" disabled={!capabilities.messageSuggestions}>Message Draft</TabsTrigger><TabsTrigger value="homework" disabled={!capabilities.homeworkGeneration}>Homework</TabsTrigger><TabsTrigger value="translate" disabled={!capabilities.translation}>Translate</TabsTrigger></TabsList>

        <TabsContent value="message">
          <Card>
            <CardHeader><CardTitle>AI Message Draft</CardTitle><CardDescription>Generate message suggestions</CardDescription></CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Recipient</Label>
                  <Select value={msgRecipient} onValueChange={(v) => setMsgRecipient(v as typeof msgRecipient)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="parent">Parent</SelectItem><SelectItem value="student">Student</SelectItem><SelectItem value="staff">Staff</SelectItem></SelectContent>
                  </Select>
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Type</Label>
                  <Select value={msgType} onValueChange={(v) => setMsgType(v as typeof msgType)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="announcement">Announcement</SelectItem><SelectItem value="reminder">Reminder</SelectItem><SelectItem value="notification">Notification</SelectItem><SelectItem value="feedback">Feedback</SelectItem></SelectContent>
                  </Select>
                </Box>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Context</Label><Textarea placeholder="Describe what you want to communicate..." value={msgContext} onChange={(e) => setMsgContext(e.target.value)} /></Box>
              <Button
                onClick={() => { Promise.resolve(suggestMessage({ context: msgContext, recipientType: msgRecipient, messageType: msgType })).catch(() => { /* useAI* onError already toasts the failure */ }); }}
                disabled={!capabilities.messageSuggestions || msgLoading || !msgContext}
                aria-label="Generate message draft"
              >
                {msgLoading ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : <AutoAwesomeIcon sx={{ height: 16, width: 16, mr: 1 }} />} Generate
              </Button>
              {suggestion && <Box sx={{ mt: 2, p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}><strong>Suggestion:</strong><Box component="p" sx={{ mt: 1 }}>{suggestion.text}</Box></Box>}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="homework">
          <Card>
            <CardHeader><CardTitle>AI Homework Creator</CardTitle><CardDescription>Generate assignments</CardDescription></CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Subject</Label><Input value={hwSubject} onChange={(e) => setHwSubject(e.target.value)} placeholder="e.g. Mathematics" /></Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Topic</Label><Input value={hwTopic} onChange={(e) => setHwTopic(e.target.value)} placeholder="e.g. Quadratic equations" /></Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Grade Level</Label><Input value={hwGrade} onChange={(e) => setHwGrade(e.target.value)} placeholder="e.g. Grade 10" /></Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Difficulty</Label>
                  <Select value={hwDifficulty} onValueChange={(v) => setHwDifficulty(v as typeof hwDifficulty)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="easy">Easy</SelectItem><SelectItem value="medium">Medium</SelectItem><SelectItem value="hard">Hard</SelectItem></SelectContent>
                  </Select>
                </Box>
              </Box>
              <Button
                onClick={() => { Promise.resolve(generateHomework({ subject: hwSubject, topic: hwTopic, gradeLevel: hwGrade, difficulty: hwDifficulty })).catch(() => { /* useAI* onError already toasts the failure */ }); }}
                disabled={!capabilities.homeworkGeneration || hwLoading || !hwSubject || !hwTopic}
                aria-label="Generate homework assignment"
              >
                {hwLoading ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : <AssignmentIcon sx={{ height: 16, width: 16, mr: 1 }} />} Generate Homework
              </Button>
              {homework && <Box sx={{ mt: 2, p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}><strong>{homework.title}</strong><Box component="p" sx={{ mt: 1 }}>{homework.questions?.length || 0} questions ({homework.totalPoints} pts)</Box></Box>}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="translate">
          <Card>
            <CardHeader><CardTitle>AI Translation</CardTitle><CardDescription>Translate text between languages</CardDescription></CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>From</Label>
                  <Select value={transFrom} onValueChange={(v) => setTransFrom(v as typeof transFrom)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{SUPPORTED_LANGUAGES.map((l) => <SelectItem key={l.code} value={l.code}>{l.name}</SelectItem>)}</SelectContent>
                  </Select>
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>To</Label>
                  <Select value={transTo} onValueChange={(v) => setTransTo(v as typeof transTo)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{SUPPORTED_LANGUAGES.map((l) => <SelectItem key={l.code} value={l.code}>{l.name}</SelectItem>)}</SelectContent>
                  </Select>
                </Box>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Text</Label><Textarea value={transText} onChange={(e) => setTransText(e.target.value)} placeholder="Enter text to translate..." /></Box>
              <Button
                onClick={() => { Promise.resolve(translate({ text: transText, from: transFrom, to: transTo })).catch(() => { /* useAI* onError already toasts the failure */ }); }}
                disabled={!capabilities.translation || transLoading || !transText}
                aria-label="Translate text"
              >
                {transLoading ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : <TranslateIcon sx={{ height: 16, width: 16, mr: 1 }} />} Translate
              </Button>
              {translation && <Box sx={{ mt: 2, p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}><strong>Translation ({translation.from} → {translation.to}):</strong><Box component="p" sx={{ mt: 1 }}>{translation.translatedText}</Box></Box>}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
