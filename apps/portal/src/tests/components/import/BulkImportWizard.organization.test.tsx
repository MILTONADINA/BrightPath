import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const setOrganizationId = vi.fn();

vi.mock("@/components/import/bulk-import/useImportWizard", () => ({
  useImportWizard: () => ({
    step: "upload",
    setStep: vi.fn(),
    entityType: "students",
    setEntityType: vi.fn(),
    file: null,
    headers: [],
    rows: [],
    mapping: {},
    setMapping: vi.fn(),
    validationResult: null,
    organizationId: "org-a",
    setOrganizationId,
    organizationOptions: [
      { id: "org-a", name: "North Campus" },
      { id: "org-b", name: "South Campus" },
    ],
    organizationOptionsError: null,
    isProcessing: false,
    downloadTemplate: vi.fn(),
    handleFileUpload: vi.fn(),
    handleValidate: vi.fn(),
    handleCommit: vi.fn(),
    downloadErrorsCSV: vi.fn(),
  }),
}));

vi.mock("@/components/ui/card", () => ({
  Card: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardDescription: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardTitle: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/ui/progress", () => ({
  Progress: () => <div />,
}));
vi.mock("@/components/ui/FeatureGate", () => ({
  FeatureGate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/import/bulk-import/FileUploadStep", () => ({
  FileUploadStep: () => <div>upload</div>,
}));
vi.mock("@/components/import/bulk-import/FieldMappingStep", () => ({
  FieldMappingStep: () => <div>mapping</div>,
}));
vi.mock("@/components/import/bulk-import/ImportValidationStep", () => ({
  ImportValidationStep: () => <div>validation</div>,
}));

describe("BulkImportWizard organization scope", () => {
  beforeEach(() => setOrganizationId.mockClear());

  it("renders every authorized organization and forwards the chosen id", async () => {
    const { BulkImportWizard } = await import(
      "@/components/import/BulkImportWizard"
    );
    render(<BulkImportWizard />);

    const picker = screen.getByRole("combobox", { name: /organization/i });
    fireEvent.mouseDown(picker);
    fireEvent.click(await screen.findByText("South Campus"));

    expect(screen.getAllByText("North Campus").length).toBeGreaterThan(0);
    expect(setOrganizationId).toHaveBeenCalledWith("org-b");
  });
});
