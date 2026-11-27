import { useEffect, useRef, useState } from "react";
import Box from "@mui/material/Box";
import CameraAltIcon from "@mui/icons-material/CameraAlt";
import CircularProgress from "@mui/material/CircularProgress";
import CloseIcon from "@mui/icons-material/Close";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useFileUpload } from "@/hooks/useFileUpload";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface StudentPhotoUploadProps {
  currentPhotoUrl?: string;
  studentId: string;
  studentName: string;
  /**
   * Feature 26 FR-012: called with the uploaded file's id (a non-authorizing
   * reference), or "" on removal. No storage URL or path is ever passed out.
   */
  onPhotoUpdated?: (fileId: string) => void;
}

export function StudentPhotoUpload({
  currentPhotoUrl,
  studentId,
  studentName,
  onPhotoUpdated,
}: StudentPhotoUploadProps) {
  const [photoUrl, setPhotoUrl] = useState(currentPhotoUrl);
  const { uploadFile, isUploading } = useFileUpload();
  // Local preview only: a blob: URL of the user's own file, never a provider URL.
  const previewRef = useRef<string | null>(null);
  const releasePreview = () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = null;
  };
  useEffect(() => releasePreview, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type and size
    if (!file.type.startsWith("image/")) {
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      return;
    }

    const uploaded = await uploadFile(file, {
      category: "avatar",
      entityType: "student",
      entityId: studentId,
    });
    if (uploaded) {
      releasePreview();
      previewRef.current = URL.createObjectURL(file);
      setPhotoUrl(previewRef.current);
      onPhotoUpdated?.(uploaded.id);
    }
  };

  // Removal clears the local reference; the file record is retired by the
  // backend file lifecycle, never by a client-chosen bucket path.
  const handleRemovePhoto = () => {
    if (!photoUrl) return;
    releasePreview();
    setPhotoUrl(undefined);
    onPhotoUpdated?.("");
  };

  const initials = studentName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
      <Avatar sx={{ height: 128, width: 128 }}>
        <AvatarImage src={photoUrl} alt={studentName} />
        <AvatarFallback sx={{ fontSize: '1.5rem' }}>{initials}</AvatarFallback>
      </Avatar>

      <Box sx={{ display: 'flex', gap: 1 }}>
        <Box sx={{ position: 'relative' }}>
          <Input
            id={`photo-upload-${studentId}`}
            type="file"
            accept="image/*"
            onChange={(e) => { void handleFileChange(e); /* void: useFileUpload.uploadFile catches and toasts its own errors */ }}
            disabled={isUploading}
            sx={{ display: 'none' }}
          />
          <Label htmlFor={`photo-upload-${studentId}`}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isUploading}
              asChild
            >
              <span>
                {isUploading ? (
                  <>
                    <CircularProgress size={16} sx={{ mr: 1 }} />
                    Uploading...
                  </>
                ) : (
                  <>
                    <CameraAltIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    Upload Photo
                  </>
                )}
              </span>
            </Button>
          </Label>
        </Box>

        {photoUrl && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => { void handleRemovePhoto(); /* void: useFileUpload.deleteFile catches and toasts its own errors */ }}
            disabled={isUploading}
          >
            <CloseIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Remove
          </Button>
        )}
      </Box>

      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', textAlign: 'center' }}>
        Maximum size: 5MB. Formats: JPG, PNG, WebP
      </Box>
    </Box>
  );
}
