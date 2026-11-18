import { DataImportStep } from "@/components/onboarding/steps/DataImportStep";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import TableChartIcon from "@mui/icons-material/TableChart";
import UploadIcon from "@mui/icons-material/Upload";
import { PageHeader } from "@/components/shared/PageHeader";
import { useToast } from "@/hooks/useToast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import Box from "@mui/material/Box";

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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Data Import"
        description="Bulk import students, staff, classes, courses, and course units with advanced features"
      />

      {/* Feature Highlights */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {features.map((feature) => (
          <Card key={feature.title}>
            <CardHeader sx={{ pb: 1.5 }}>
              <feature.icon sx={{ height: 32, width: 32, color: 'primary.main', mb: 1 }} />
              <CardTitle sx={{ fontSize: '1rem' }}>{feature.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription sx={{ fontSize: '0.875rem' }}>
                {feature.description}
              </CardDescription>
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* Import Component */}
      <DataImportStep
        onNext={handleComplete}
        onSkip={() => {
          // User navigated away or clicked back
        }}
        correlationId={`data-import-${Date.now()}`}
        stepNumber={1}
        totalSteps={1}
      />
    </Box>
  );
}
