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
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAISettings, useAIMessageDraft, useAIHomeworkCreator, useAITranslation, SUPPORTED_LANGUAGES } from "@/hooks/useAI";
import { useTranslation } from "react-i18next";

export default function AIToolsPage() {
  const { t } = useTranslation('pages');
  const { isAIEnabled, isLoading: settingsLoading } = useAISettings();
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
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress /></div>;
  }

  return (
    <div className="space-y-6">
      <PageHeader title="AI Tools" description="AI-powered assistants for education" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">AI Status</CardTitle>
            <AutoAwesomeIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className={`text-2xl font-bold ${isAIEnabled ? "text-green-600" : "text-gray-400"}`}>{isAIEnabled ? "Enabled" : "Disabled"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Messages</CardTitle>
            <MessageIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{suggestion ? "Ready" : "-"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Homework</CardTitle>
            <AssignmentIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{homework ? `${homework.questions?.length || 0} Q` : "-"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Translation</CardTitle>
            <TranslateIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{translation ? "Done" : "-"}</div></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="message" className="space-y-4">
        <TabsList><TabsTrigger value="message">Message Draft</TabsTrigger><TabsTrigger value="homework">Homework</TabsTrigger><TabsTrigger value="translate">Translate</TabsTrigger></TabsList>

        <TabsContent value="message">
          <Card>
            <CardHeader><CardTitle>AI Message Draft</CardTitle><CardDescription>Generate message suggestions</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2"><Label>Recipient</Label>
                  <Select value={msgRecipient} onValueChange={(v) => setMsgRecipient(v as typeof msgRecipient)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="parent">Parent</SelectItem><SelectItem value="student">Student</SelectItem><SelectItem value="staff">Staff</SelectItem></SelectContent>
                  </Select>
                </div>
                <div className="space-y-2"><Label>Type</Label>
                  <Select value={msgType} onValueChange={(v) => setMsgType(v as typeof msgType)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="announcement">Announcement</SelectItem><SelectItem value="reminder">Reminder</SelectItem><SelectItem value="notification">Notification</SelectItem><SelectItem value="feedback">Feedback</SelectItem></SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2"><Label>Context</Label><Textarea placeholder="Describe what you want to communicate..." value={msgContext} onChange={(e) => setMsgContext(e.target.value)} /></div>
              <Button 
                onClick={() => suggestMessage({ context: msgContext, recipientType: msgRecipient, messageType: msgType })} 
                disabled={msgLoading || !msgContext}
                aria-label="Generate message draft"
              >
                {msgLoading ? <CircularProgress className="h-4 w-4 mr-2" /> : <AutoAwesomeIcon className="h-4 w-4 mr-2" />} Generate
              </Button>
              {suggestion && <div className="mt-4 p-4 bg-muted rounded-lg"><strong>Suggestion:</strong><p className="mt-2">{suggestion.text}</p></div>}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="homework">
          <Card>
            <CardHeader><CardTitle>AI Homework Creator</CardTitle><CardDescription>Generate assignments</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2"><Label>Subject</Label><Input value={hwSubject} onChange={(e) => setHwSubject(e.target.value)} placeholder="e.g. Mathematics" /></div>
                <div className="space-y-2"><Label>Topic</Label><Input value={hwTopic} onChange={(e) => setHwTopic(e.target.value)} placeholder="e.g. Quadratic equations" /></div>
                <div className="space-y-2"><Label>Grade Level</Label><Input value={hwGrade} onChange={(e) => setHwGrade(e.target.value)} placeholder="e.g. Grade 10" /></div>
                <div className="space-y-2"><Label>Difficulty</Label>
                  <Select value={hwDifficulty} onValueChange={(v) => setHwDifficulty(v as typeof hwDifficulty)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="easy">Easy</SelectItem><SelectItem value="medium">Medium</SelectItem><SelectItem value="hard">Hard</SelectItem></SelectContent>
                  </Select>
                </div>
              </div>
              <Button 
                onClick={() => generateHomework({ subject: hwSubject, topic: hwTopic, gradeLevel: hwGrade, difficulty: hwDifficulty })} 
                disabled={hwLoading || !hwSubject || !hwTopic}
                aria-label="Generate homework assignment"
              >
                {hwLoading ? <CircularProgress className="h-4 w-4 mr-2" /> : <AssignmentIcon className="h-4 w-4 mr-2" />} Generate Homework
              </Button>
              {homework && <div className="mt-4 p-4 bg-muted rounded-lg"><strong>{homework.title}</strong><p className="mt-2">{homework.questions?.length || 0} questions ({homework.totalPoints} pts)</p></div>}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="translate">
          <Card>
            <CardHeader><CardTitle>AI Translation</CardTitle><CardDescription>Translate text between languages</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2"><Label>From</Label>
                  <Select value={transFrom} onValueChange={(v) => setTransFrom(v as typeof transFrom)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{SUPPORTED_LANGUAGES.map((l) => <SelectItem key={l.code} value={l.code}>{l.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2"><Label>To</Label>
                  <Select value={transTo} onValueChange={(v) => setTransTo(v as typeof transTo)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{SUPPORTED_LANGUAGES.map((l) => <SelectItem key={l.code} value={l.code}>{l.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2"><Label>Text</Label><Textarea value={transText} onChange={(e) => setTransText(e.target.value)} placeholder="Enter text to translate..." /></div>
              <Button 
                onClick={() => translate({ text: transText, from: transFrom, to: transTo })} 
                disabled={transLoading || !transText}
                aria-label="Translate text"
              >
                {transLoading ? <CircularProgress className="h-4 w-4 mr-2" /> : <TranslateIcon className="h-4 w-4 mr-2" />} Translate
              </Button>
              {translation && <div className="mt-4 p-4 bg-muted rounded-lg"><strong>Translation ({translation.from} → {translation.to}):</strong><p className="mt-2">{translation.translatedText}</p></div>}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
