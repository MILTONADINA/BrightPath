import { useRef } from "react";
import UploadIcon from "@mui/icons-material/Upload";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from "@/components/ui/form";
import { Box } from "@mui/material";
import type { Control } from "react-hook-form";
import type { UploadMaterialFormData } from "./UploadMaterialDialog";

interface UploadMaterialFormActionsProps {
  control: Control<UploadMaterialFormData>;
  selectedFile: File | null;
  onFileChange: (file: File | null) => void;
  isPending: boolean;
  isChecking: boolean;
  onCancel: () => void;
}

export function UploadMaterialFormActions({
  control,
  selectedFile,
  onFileChange,
  isPending,
  isChecking,
  onCancel,
}: UploadMaterialFormActionsProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <FormLabel>File</FormLabel>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Button
            type="button"
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
          >
            <UploadIcon sx={{ mr: 1, height: 16, width: 16 }} />
            {selectedFile ? "Change File" : "Choose File"}
          </Button>
          {selectedFile && (
            <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              {selectedFile.name}
            </Box>
          )}
          <Box
            component="input"
            ref={fileInputRef}
            type="file"
            sx={{ display: 'none' }}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => onFileChange(e.target.files?.[0] || null)}
            accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"
            aria-label="Upload course material file"
          />
        </Box>
      </Box>

      <FormField
        control={control}
        name="is_published"
        render={({ field }) => (
          <FormItem sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderRadius: 2, border: 1, borderColor: 'divider', p: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
              <FormLabel sx={{ fontSize: '1rem' }}>
                Publish Immediately
              </FormLabel>
              <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Make this material visible to students
              </Box>
            </Box>
            <FormControl>
              <Switch
                checked={field.value}
                onCheckedChange={field.onChange}
              />
            </FormControl>
          </FormItem>
        )}
      />

      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, pt: 2 }}>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={!selectedFile || isPending || isChecking}
        >
          {isChecking
            ? "Checking quota..."
            : isPending
            ? "Uploading..."
            : "Upload Material"}
        </Button>
      </Box>
    </>
  );
}
