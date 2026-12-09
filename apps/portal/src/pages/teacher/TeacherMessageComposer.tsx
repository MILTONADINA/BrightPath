import Box from '@mui/material/Box';
import { TeacherMessageRecipients } from './TeacherMessageRecipients';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import DescriptionIcon from '@mui/icons-material/Description';
import ChatBubbleIcon from '@mui/icons-material/ChatBubble';
import MailIcon from '@mui/icons-material/Mail';
import SendIcon from '@mui/icons-material/Send';
import SmartphoneIcon from '@mui/icons-material/Smartphone';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { MESSAGE_TEMPLATES } from './hooks/useTeacherMessagesLogic';
import { MessageComposerSidebar } from './MessageComposerSidebar';
import type { MessageChannel } from '@/components/teacher/messages/types';
import type { TeacherMessageComposerProps } from './TeacherMessageComposer.types';
import { WHATSAPP_CAPABILITY } from '@/lib/communication-channel-capabilities';

export function TeacherMessageComposer(props: TeacherMessageComposerProps) {
  const {
    channel,
    setChannel,
    subject,
    setSubject,
    body,
    setBody,
    selectedTemplate,
    isSendingMessage,
    recipientCount,
    quotaBlocked,
    aiLoading,
    aiAvailable,
    aiCapabilityLoading,
    aiCapabilityError,
    handleAISuggest,
    handleTemplateSelect,
    handleSend,
    quotaStatus,
  } = props;
  return (
    <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' } }}>
      {/* Message Composer */}
      <Box sx={{ gridColumn: { md: 'span 2' }, display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Card>
          <CardHeader>
            <CardTitle>Compose Message</CardTitle>
            <CardDescription>Select recipients and compose your message</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {/* Channel Selection */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Message Channel</Label>
              <Select
                value={channel}
                onValueChange={(value) => {
                  if (value === 'email' || value === 'sms' || value === 'whatsapp') {
                    setChannel(value satisfies MessageChannel);
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="email">
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <MailIcon sx={{ height: 16, width: 16 }} />
                      Email
                    </Box>
                  </SelectItem>
                  <SelectItem value="sms">
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <SmartphoneIcon sx={{ height: 16, width: 16 }} />
                      SMS
                    </Box>
                  </SelectItem>
                  <SelectItem value="whatsapp" disabled={!WHATSAPP_CAPABILITY.available}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <ChatBubbleIcon sx={{ height: 16, width: 16 }} />
                      WhatsApp {!WHATSAPP_CAPABILITY.available && '(Unavailable)'}
                    </Box>
                  </SelectItem>
                </SelectContent>
              </Select>
            </Box>

            <TeacherMessageRecipients {...props} />

            {/* Template Selection */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Message Template (Optional)</Label>
              <Select value={selectedTemplate} onValueChange={handleTemplateSelect}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a template" />
                </SelectTrigger>
                <SelectContent>
                  {MESSAGE_TEMPLATES.filter(
                    (t) => t.channel === channel || channel === 'email'
                  ).map((template) => (
                    <SelectItem key={template.id} value={template.id}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <DescriptionIcon sx={{ height: 16, width: 16 }} />
                        {template.name}
                      </Box>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            {/* Subject */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Subject</Label>
              <Input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Enter message subject"
                sx={{ minHeight: '44px' }}
              />
            </Box>

            {/* Message Body */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Label>Message</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAISuggest}
                  disabled={aiLoading || aiCapabilityLoading || !aiAvailable || !subject.trim()}
                  title={
                    aiCapabilityError
                      ? 'AI availability could not be confirmed'
                      : !aiAvailable
                        ? 'AI message suggestions are disabled'
                        : undefined
                  }
                  sx={{ fontSize: '0.75rem' }}
                >
                  <AutoAwesomeIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                  {aiLoading
                    ? 'Generating...'
                    : aiCapabilityLoading
                      ? 'Checking AI...'
                      : 'AI Suggest'}
                </Button>
              </Box>
              <Textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Type your message here..."
                rows={8}
              />
              {channel === 'sms' && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Character count: {body.length} / 160 (SMS limit)
                </Box>
              )}
            </Box>

            {/* Recipient Count */}
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                p: 1.5,
                bgcolor: 'action.hover',
                borderRadius: 1,
              }}
            >
              <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
                Recipients:
              </Box>
              <Badge variant="secondary">{recipientCount}</Badge>
            </Box>

            {/* Send Button */}
            <Button
              onClick={handleSend}
              disabled={
                props.parentsIncomplete ||
                isSendingMessage ||
                quotaBlocked ||
                !subject.trim() ||
                !body.trim() ||
                recipientCount === 0
              }
              sx={{ width: '100%', minHeight: '44px' }}
              size="lg"
            >
              {isSendingMessage ? (
                <>
                  <AccessTimeIcon sx={{ height: 16, width: 16, mr: 1.0 }} />
                  Sending...
                </>
              ) : (
                <>
                  <SendIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Send to {recipientCount} {recipientCount === 1 ? 'recipient' : 'recipients'}
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      </Box>

      {/* Templates & Info Sidebar */}
      <MessageComposerSidebar
        channel={channel}
        quotaStatus={quotaStatus}
        handleTemplateSelect={handleTemplateSelect}
      />
    </Box>
  );
}
