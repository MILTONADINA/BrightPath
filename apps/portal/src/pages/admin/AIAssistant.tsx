/**
 * AI Assistant
 * AI-powered tools for teachers and administrators
 */

import { useState } from "react";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import TranslateIcon from "@mui/icons-material/Translate";
import AssignmentIcon from "@mui/icons-material/Assignment";
import MessageIcon from "@mui/icons-material/Message";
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
import { useAIMessageDraft, useAIHomeworkCreator, useAITranslation, useAISettings, SUPPORTED_LANGUAGES } from "@/hooks/useAI";

import Box from "@mui/material/Box";

export default function AIAssistant() {

  const {
    capabilities,
    isAIEnabled,
    isLoading: settingsLoading,
    error: settingsError,
    refetch: refetchSettings,
  } = useAISettings();
  const { suggestMessage, isLoading: messageLoading, suggestion } = useAIMessageDraft();
  const { generateHomework, isLoading: homeworkLoading, homework } = useAIHomeworkCreator();
  const { translate, isLoading: translateLoading, translation } = useAITranslation();

  const [messageContext, setMessageContext] = useState("");
  const [messageType, setMessageType] = useState<"announcement" | "reminder" | "notification" | "feedback">("announcement");
  const [recipientType, setRecipientType] = useState<"parent" | "student" | "staff">("parent");

  const [homeworkSubject, setHomeworkSubject] = useState("");
  const [homeworkTopic, setHomeworkTopic] = useState("");
  const [homeworkGrade, setHomeworkGrade] = useState("");
  const [homeworkDifficulty, setHomeworkDifficulty] = useState<"easy" | "medium" | "hard">("medium");

  const [translateText, setTranslateText] = useState("");
  const [translateFrom, setTranslateFrom] = useState<"en" | "fr" | "sw">("en");
  const [translateTo, setTranslateTo] = useState<"en" | "fr" | "sw">("sw");

  if (settingsLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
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

  if (!isAIEnabled) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader title="AI Assistant" description="AI-powered tools for education" />
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <AutoAwesomeIcon sx={{ height: 64, width: 64, mx: 'auto', mb: 2, color: 'text.secondary', opacity: 0.3 }} />
            <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>AI Features Not Enabled</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>Contact your administrator to enable AI features for your school.</Box>
          </CardContent>
        </Card>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="AI Assistant" description="AI-powered tools for teachers and administrators" />

      <Tabs
        defaultValue={capabilities.messageSuggestions
          ? "messages"
          : capabilities.homeworkGeneration
            ? "homework"
            : "translate"}
        sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
      >
        <TabsList>
          <TabsTrigger value="messages" disabled={!capabilities.messageSuggestions}><MessageIcon sx={{ height: 16, width: 16, mr: 1 }} />Message Drafts</TabsTrigger>
          <TabsTrigger value="homework" disabled={!capabilities.homeworkGeneration}><AssignmentIcon sx={{ height: 16, width: 16, mr: 1 }} />Homework Creator</TabsTrigger>
          <TabsTrigger value="translate" disabled={!capabilities.translation}><TranslateIcon sx={{ height: 16, width: 16, mr: 1 }} />Translation</TabsTrigger>
        </TabsList>

        <TabsContent value="messages">
          <Card>
            <CardHeader><CardTitle>AI Message Draft</CardTitle><CardDescription>Generate professional message drafts</CardDescription></CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Recipient Type</Label>
                  <Select value={recipientType} onValueChange={(v) => setRecipientType(v as typeof recipientType)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="parent">Parents</SelectItem><SelectItem value="student">Students</SelectItem><SelectItem value="staff">Staff</SelectItem></SelectContent>
                  </Select>
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Message Type</Label>
                  <Select value={messageType} onValueChange={(v) => setMessageType(v as typeof messageType)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="announcement">Announcement</SelectItem><SelectItem value="reminder">Reminder</SelectItem><SelectItem value="notification">Notification</SelectItem><SelectItem value="feedback">Feedback</SelectItem></SelectContent>
                  </Select>
                </Box>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Context</Label><Textarea value={messageContext} onChange={(e) => setMessageContext(e.target.value)} placeholder="Describe what you want to communicate..." rows={3} /></Box>
              <Button
                onClick={() => { Promise.resolve(suggestMessage({ context: messageContext, recipientType, messageType })).catch(() => { /* useAI* onError already toasts the failure */ }); }}
                disabled={!capabilities.messageSuggestions || !messageContext || messageLoading}
                aria-label="Generate message draft"
              >
                {messageLoading ? "Generating..." : "Generate Draft"}
              </Button>
              {suggestion && (<Box sx={{ mt: 2, p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}><Label sx={{ mb: 1, display: 'block' }}>Generated Draft:</Label><Box component="p" sx={{ whiteSpace: 'pre-wrap' }}>{suggestion.text}</Box></Box>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="homework">
          <Card>
            <CardHeader><CardTitle>AI Homework Creator</CardTitle><CardDescription>Generate homework assignments</CardDescription></CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Subject</Label><Input value={homeworkSubject} onChange={(e) => setHomeworkSubject(e.target.value)} placeholder="e.g., Mathematics" /></Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Topic</Label><Input value={homeworkTopic} onChange={(e) => setHomeworkTopic(e.target.value)} placeholder="e.g., Quadratic Equations" /></Box>
              </Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Grade Level</Label><Input value={homeworkGrade} onChange={(e) => setHomeworkGrade(e.target.value)} placeholder="e.g., Grade 10" /></Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Difficulty</Label>
                  <Select value={homeworkDifficulty} onValueChange={(v) => setHomeworkDifficulty(v as typeof homeworkDifficulty)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="easy">Easy</SelectItem><SelectItem value="medium">Medium</SelectItem><SelectItem value="hard">Hard</SelectItem></SelectContent>
                  </Select>
                </Box>
              </Box>
              <Button
                onClick={() => { Promise.resolve(generateHomework({ subject: homeworkSubject, topic: homeworkTopic, gradeLevel: homeworkGrade, difficulty: homeworkDifficulty })).catch(() => { /* useAI* onError already toasts the failure */ }); }}
                disabled={!capabilities.homeworkGeneration || !homeworkSubject || !homeworkTopic || !homeworkGrade || homeworkLoading}
                aria-label="Generate homework assignment"
              >
                {homeworkLoading ? "Generating..." : "Generate Homework"}
              </Button>
              {homework && (<Box sx={{ mt: 2, p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}><Box component="h4" sx={{ fontWeight: 600, mb: 1 }}>{homework.title}</Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 2 }}>{homework.instructions}</Box><Box component="p" sx={{ fontSize: '0.875rem' }}>Total Points: {homework.totalPoints}</Box></Box>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="translate">
          <Card>
            <CardHeader><CardTitle>AI Translation</CardTitle><CardDescription>Translate text between languages</CardDescription></CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>From</Label>
                  <Select value={translateFrom} onValueChange={(v) => setTranslateFrom(v as typeof translateFrom)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{SUPPORTED_LANGUAGES.map((l) => (<SelectItem key={l.code} value={l.code}>{l.name}</SelectItem>))}</SelectContent>
                  </Select>
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>To</Label>
                  <Select value={translateTo} onValueChange={(v) => setTranslateTo(v as typeof translateTo)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{SUPPORTED_LANGUAGES.map((l) => (<SelectItem key={l.code} value={l.code}>{l.name}</SelectItem>))}</SelectContent>
                  </Select>
                </Box>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Text to Translate</Label><Textarea value={translateText} onChange={(e) => setTranslateText(e.target.value)} placeholder="Enter text to translate..." rows={4} /></Box>
              <Button
                onClick={() => { Promise.resolve(translate({ text: translateText, from: translateFrom, to: translateTo })).catch(() => { /* useAI* onError already toasts the failure */ }); }}
                disabled={!capabilities.translation || !translateText || translateLoading}
                aria-label="Translate text"
              >
                {translateLoading ? "Translating..." : "Translate"}
              </Button>
              {translation && (<Box sx={{ mt: 2, p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}><Label sx={{ mb: 1, display: 'block' }}>Translation:</Label><Box component="p" sx={{ whiteSpace: 'pre-wrap' }}>{translation.translatedText}</Box></Box>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
