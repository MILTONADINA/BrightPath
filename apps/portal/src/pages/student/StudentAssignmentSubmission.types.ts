import type { DropzoneRootProps, DropzoneInputProps } from "react-dropzone";
import type { StudentAssignmentView, StudentSubmissionView } from "./types";

// Props contract for the StudentAssignmentSubmission presentational
// component, extracted to a sibling type module (Q-10) so the .tsx stays
// under the 300-line portal limit. Mirrors the TeacherMessageComposer.types
// pattern.
export interface StudentAssignmentSubmissionProps {
  assignment: StudentAssignmentView;
  submission: StudentSubmissionView | null;
  canSubmit: boolean;
  textContent: string;
  setTextContent: (value: string) => void;
  submissionNotes: string;
  setSubmissionNotes: (value: string) => void;
  uploadedFiles: File[];
  removeUploadedFile: (index: number) => void;
  handleDeleteExistingFile: (fileId: string, storagePath: string) => void;
  handleSaveDraft: () => void;
  saveDraftPending: boolean;
  setShowSubmitDialog: (value: boolean) => void;
  dropzone: {
    getRootProps: () => DropzoneRootProps;
    getInputProps: () => DropzoneInputProps;
    isDragActive: boolean;
  };
}
