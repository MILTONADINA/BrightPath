import Box from "@mui/material/Box";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import WarningIcon from "@mui/icons-material/Warning";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface ContrastResult {
  passes: boolean;
  isCritical?: boolean;
  message: string;
  suggestion?: string;
}

interface ColorPickerFieldProps {
  id: string;
  label: string;
  colorValue: string;
  textValue: string;
  onColorChange: (value: string) => void;
  onTextChange: (value: string) => void;
  placeholder: string;
  error?: string;
  contrastResult: ContrastResult | null;
  ariaLabel: string;
}

export function ColorPickerField({
  id,
  label,
  colorValue,
  textValue,
  onColorChange,
  onTextChange,
  placeholder,
  error,
  contrastResult,
  ariaLabel,
}: ColorPickerFieldProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Label htmlFor={id}>{label}</Label>
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Input
          id={id}
          type="color"
          value={colorValue}
          onChange={(e) => onColorChange(e.target.value)}
          sx={{ height: 40, width: 64, cursor: 'pointer' }}
        />
        <Input
          id={`${id}Text`}
          type="text"
          value={textValue}
          onChange={(e) => onTextChange(e.target.value)}
          placeholder={placeholder}
          sx={{ flex: 1, fontFamily: 'monospace', fontSize: '0.875rem' }}
          aria-label={ariaLabel}
        />
      </Box>
      {error && (
        <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
          {error}
        </Box>
      )}
      {contrastResult && (
        <Box sx={{ mt: 0.5 }}>
          {contrastResult.passes ? (
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'success.main', display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <CheckCircleIcon sx={{ height: 12, width: 12 }} />
              {contrastResult.message}
            </Box>
          ) : (
            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, p: 1, bgcolor: 'warning.light', border: 1, borderColor: 'warning.main', borderRadius: 1 }}>
              <WarningIcon sx={{ height: 12, width: 12, color: 'warning.dark', mt: 0.25, flexShrink: 0 }} />
              <Box sx={{ fontSize: '0.75rem', color: 'warning.dark' }}>
                {contrastResult.message}
                {contrastResult.suggestion && (
                  <Box component="span" sx={{ display: 'block', mt: 0.5 }}>
                    Tip: {contrastResult.suggestion}
                  </Box>
                )}
              </Box>
            </Box>
          )}
        </Box>
      )}
    </Box>
  );
}
