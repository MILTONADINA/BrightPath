import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckIcon from "@mui/icons-material/Check";
import CircularProgress from "@mui/material/CircularProgress";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Box } from "@mui/material";

interface AiSuggestionPanelProps {
  isGeneratingAI: boolean;
  aiSuggestion: string | null;
  showAiSuggestion: boolean;
  subject: string;
  onSuggest: () => void;
  onUseSuggestion: () => void;
  onDismiss: () => void;
}

export function AiSuggestionButton({
  isGeneratingAI,
  subject,
  onSuggest,
}: Pick<AiSuggestionPanelProps, "isGeneratingAI" | "subject" | "onSuggest">) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={onSuggest}
      disabled={isGeneratingAI || !subject}
      sx={{ fontSize: '0.75rem' }}
    >
      {isGeneratingAI ? (
        <>
          <CircularProgress sx={{ mr: 0.5, height: 12, width: 12, animation: 'spin 1s linear infinite' }} />
          Generating...
        </>
      ) : (
        <>
          <AutoAwesomeIcon sx={{ mr: 0.5, height: 12, width: 12 }} />
          Suggest Message
        </>
      )}
    </Button>
  );
}

export function AiSuggestionCard({
  aiSuggestion,
  showAiSuggestion,
  onUseSuggestion,
  onDismiss,
}: Pick<AiSuggestionPanelProps, "aiSuggestion" | "showAiSuggestion" | "onUseSuggestion" | "onDismiss">) {
  if (!showAiSuggestion || !aiSuggestion) return null;

  return (
    <Card sx={{ borderColor: 'primary.light', bgcolor: 'action.hover' }}>
      <CardContent sx={{ p: 1.5, display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontSize: '0.75rem', fontWeight: 500, color: 'primary.main' }}>
            <AutoAwesomeIcon sx={{ height: 12, width: 12 }} />
            AI Suggestion
          </Box>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onDismiss}
            aria-label="Dismiss suggestion"
            sx={{ height: 24, width: 24, p: 0 }}
          >
            <CancelIcon sx={{ height: 16, width: 16 }} />
          </Button>
        </Box>
        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', whiteSpace: 'pre-wrap' }}>
          {aiSuggestion}
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            type="button"
            size="sm"
            onClick={onUseSuggestion}
            sx={{ fontSize: '0.75rem' }}
          >
            <CheckIcon sx={{ mr: 0.5, height: 12, width: 12 }} />
            Use This
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onDismiss}
            sx={{ fontSize: '0.75rem' }}
          >
            Dismiss
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}
