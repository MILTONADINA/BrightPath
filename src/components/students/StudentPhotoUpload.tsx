import { useState } from "react";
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
  onPhotoUpdated?: (url: string) => void;
}

export function StudentPhotoUpload({
  currentPhotoUrl,
  studentId,
  studentName,
  onPhotoUpdated,
}: StudentPhotoUploadProps) {
  const [photoUrl, setPhotoUrl] = useState(currentPhotoUrl);
  const { uploadFile, deleteFile, isUploading } = useFileUpload();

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

    const url = await uploadFile(file, "student-photos", studentId);
    if (url) {
      setPhotoUrl(url);
      onPhotoUpdated?.(url);
    }
  };

  const handleRemovePhoto = async () => {
    if (!photoUrl) return;

    // Extract path from URL
    const path = photoUrl.split("/").slice(-2).join("/");
    const success = await deleteFile("student-photos", path);

    if (success) {
      setPhotoUrl(undefined);
      onPhotoUpdated?.("");
    }
  };

  const initials = studentName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="flex flex-col items-center gap-4">
      <Avatar className="h-32 w-32">
        <AvatarImage src={photoUrl} alt={studentName} />
        <AvatarFallback className="text-2xl">{initials}</AvatarFallback>
      </Avatar>

      <div className="flex gap-2">
        <div className="relative">
          <Input
            id={`photo-upload-${studentId}`}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            disabled={isUploading}
            className="hidden"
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
                    <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <CameraAltIcon className="mr-2 h-4 w-4" />
                    Upload Photo
                  </>
                )}
              </span>
            </Button>
          </Label>
        </div>

        {photoUrl && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRemovePhoto}
            disabled={isUploading}
          >
            <CloseIcon className="mr-2 h-4 w-4" />
            Remove
          </Button>
        )}
      </div>

      <p className="text-xs text-muted-foreground text-center">
        Maximum size: 5MB. Formats: JPG, PNG, WebP
      </p>
    </div>
  );
}
