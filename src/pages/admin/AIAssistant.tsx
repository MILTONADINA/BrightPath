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
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAIMessageDraft, useAIHomeworkCreator, useAITranslation, useAISettings, SUPPORTED_LANGUAGES } from "@/hooks/useAI";
import { useTranslation } from "react-i18next";

export default function AIAssistant() {
  const { t } = useTranslation('pages');
  const { isAIEnabled, isLoading: settingsLoading } = useAISettings();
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
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  if (!isAIEnabled) {
    return (
      <div className="space-y-6">
        <PageHeader title="AI Assistant" description="AI-powered tools for education" />
        <Card>
          <CardContent className="py-12 text-center">
            <AutoAwesomeIcon className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-30" />
            <h3 className="text-lg font-semibold mb-2">AI Features Not Enabled</h3>
            <p className="text-muted-foreground">Contact your administrator to enable AI features for your school.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="AI Assistant" description="AI-powered tools for teachers and administrators" />

      <Tabs defaultValue="messages" className="space-y-4">
        <TabsList>
          <TabsTrigger value="messages"><MessageIcon className="h-4 w-4 mr-2" />Message Drafts</TabsTrigger>
          <TabsTrigger value="homework"><AssignmentIcon className="h-4 w-4 mr-2" />Homework Creator</TabsTrigger>
          <TabsTrigger value="translate"><TranslateIcon className="h-4 w-4 mr-2" />Translation</TabsTrigger>
        </TabsList>

        <TabsContent value="messages">
          <Card>
            <CardHeader><CardTitle>AI Message Draft</CardTitle><CardDescription>Generate professional message drafts</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Recipient Type</Label>
                  <Select value={recipientType} onValueChange={(v) => setRecipientType(v as typeof recipientType)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="parent">Parents</SelectItem><SelectItem value="student">Students</SelectItem><SelectItem value="staff">Staff</SelectItem></SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Message Type</Label>
                  <Select value={messageType} onValueChange={(v) => setMessageType(v as typeof messageType)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="announcement">Announcement</SelectItem><SelectItem value="reminder">Reminder</SelectItem><SelectItem value="notification">Notification</SelectItem><SelectItem value="feedback">Feedback</SelectItem></SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2"><Label>Context</Label><Textarea value={messageContext} onChange={(e) => setMessageContext(e.target.value)} placeholder="Describe what you want to communicate..." rows={3} /></div>
              <Button 
                onClick={() => suggestMessage({ context: messageContext, recipientType, messageType })} 
                disabled={!messageContext || messageLoading}
                aria-label="Generate message draft"
              >
                {messageLoading ? "Generating..." : "Generate Draft"}
              </Button>
              {suggestion && (<div className="mt-4 p-4 bg-muted rounded-lg"><Label className="mb-2 block">Generated Draft:</Label><p className="whitespace-pre-wrap">{suggestion.text}</p></div>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="homework">
          <Card>
            <CardHeader><CardTitle>AI Homework Creator</CardTitle><CardDescription>Generate homework assignments</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>Subject</Label><Input value={homeworkSubject} onChange={(e) => setHomeworkSubject(e.target.value)} placeholder="e.g., Mathematics" /></div>
                <div className="space-y-2"><Label>Topic</Label><Input value={homeworkTopic} onChange={(e) => setHomeworkTopic(e.target.value)} placeholder="e.g., Quadratic Equations" /></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>Grade Level</Label><Input value={homeworkGrade} onChange={(e) => setHomeworkGrade(e.target.value)} placeholder="e.g., Grade 10" /></div>
                <div className="space-y-2">
                  <Label>Difficulty</Label>
                  <Select value={homeworkDifficulty} onValueChange={(v) => setHomeworkDifficulty(v as typeof homeworkDifficulty)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="easy">Easy</SelectItem><SelectItem value="medium">Medium</SelectItem><SelectItem value="hard">Hard</SelectItem></SelectContent>
                  </Select>
                </div>
              </div>
              <Button 
                onClick={() => generateHomework({ subject: homeworkSubject, topic: homeworkTopic, gradeLevel: homeworkGrade, difficulty: homeworkDifficulty })} 
                disabled={!homeworkSubject || !homeworkTopic || !homeworkGrade || homeworkLoading}
                aria-label="Generate homework assignment"
              >
                {homeworkLoading ? "Generating..." : "Generate Homework"}
              </Button>
              {homework && (<div className="mt-4 p-4 bg-muted rounded-lg"><h4 className="font-semibold mb-2">{homework.title}</h4><p className="text-sm text-muted-foreground mb-4">{homework.instructions}</p><p className="text-sm">Total Points: {homework.totalPoints}</p></div>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="translate">
          <Card>
            <CardHeader><CardTitle>AI Translation</CardTitle><CardDescription>Translate text between languages</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>From</Label>
                  <Select value={translateFrom} onValueChange={(v) => setTranslateFrom(v as typeof translateFrom)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{SUPPORTED_LANGUAGES.map((l) => (<SelectItem key={l.code} value={l.code}>{l.name}</SelectItem>))}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>To</Label>
                  <Select value={translateTo} onValueChange={(v) => setTranslateTo(v as typeof translateTo)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{SUPPORTED_LANGUAGES.map((l) => (<SelectItem key={l.code} value={l.code}>{l.name}</SelectItem>))}</SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2"><Label>Text to Translate</Label><Textarea value={translateText} onChange={(e) => setTranslateText(e.target.value)} placeholder="Enter text to translate..." rows={4} /></div>
              <Button 
                onClick={() => translate({ text: translateText, from: translateFrom, to: translateTo })} 
                disabled={!translateText || translateLoading}
                aria-label="Translate text"
              >
                {translateLoading ? "Translating..." : "Translate"}
              </Button>
              {translation && (<div className="mt-4 p-4 bg-muted rounded-lg"><Label className="mb-2 block">Translation:</Label><p className="whitespace-pre-wrap">{translation.translatedText}</p></div>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
