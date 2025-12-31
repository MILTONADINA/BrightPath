import { DataImportStep } from "@/components/onboarding/steps/DataImportStep";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import TableChartIcon from "@mui/icons-material/TableChart";
import UploadIcon from "@mui/icons-material/Upload";
import { PageHeader } from "@/components/shared/PageHeader";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function DataImportPage() {
  const { toast } = useToast();

  const handleComplete = () => {
    toast({
      title: "Import Completed",
      description: "Your data has been successfully imported",
    });
  };

  const features = [
    {
      icon: TableChartIcon,
      title: "Excel Templates with Dropdowns",
      description: "Download templates with built-in dropdown validation for easier data entry"
    },
    {
      icon: CheckCircleIcon,
      title: "Smart Input Normalization",
      description: "Automatically handles variations like 'M'/'Male'/'MALE' → 'male'"
    },
    {
      icon: UploadIcon,
      title: "Advanced Features",
      description: "Class assignments, role management, and reference data exports"
    }
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Data Import"
        description="Bulk import students, staff, classes, courses, and course units with advanced features"
      />

      {/* Feature Highlights */}
      <div className="grid gap-4 md:grid-cols-3">
        {features.map((feature) => (
          <Card key={feature.title}>
            <CardHeader className="pb-3">
              <feature.icon className="h-8 w-8 text-primary mb-2" />
              <CardTitle className="text-base">{feature.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-sm">
                {feature.description}
              </CardDescription>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Import Component */}
      <DataImportStep
        onNext={handleComplete}
        onSkip={() => {
          // User navigated away or clicked back
        }}
        correlationId={`data-import-${Date.now()}`}
      />
    </div>
  );
}
