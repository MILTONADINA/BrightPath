import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import BusinessIcon from "@mui/icons-material/Business";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import Divider from "@mui/material/Divider";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { fetchSchoolById } from "@/lib/api/owner";

function DetailField({ label, value }: { label: string; value?: string | null }) {
  return (
    <Box>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography sx={{ overflowWrap: "anywhere" }}>{value?.trim() || "Not provided"}</Typography>
    </Box>
  );
}

export default function OwnerSchoolDetail() {
  const { schoolId } = useParams<{ schoolId: string }>();
  const navigate = useNavigate();
  const schoolQuery = useQuery({
    queryKey: ["owner-school", schoolId],
    queryFn: () => fetchSchoolById(schoolId as string),
    enabled: Boolean(schoolId),
    retry: 1,
  });

  const backButton = (
    <Button
      variant="outlined"
      startIcon={<ArrowBackIcon />}
      onClick={() => { void navigate("/owner/schools"); /* void: router navigation does not reject unhandled */ }}
    >
      Back to schools
    </Button>
  );

  if (!schoolId) {
    return (
      <Stack spacing={2}>
        <Box>{backButton}</Box>
        <ErrorState
          title="School details unavailable"
          message="No school was selected. Return to the schools directory and try again."
        />
      </Stack>
    );
  }

  if (schoolQuery.isPending) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 10 }}>
        <CircularProgress aria-label="Loading school details" />
      </Box>
    );
  }

  if (schoolQuery.isError || !schoolQuery.data) {
    return (
      <Stack spacing={2}>
        <Box>{backButton}</Box>
        <ErrorState
          error={schoolQuery.error}
          title="School details unavailable"
          message="We could not load this school. Please try again."
          retry={() => void schoolQuery.refetch()}
        />
      </Stack>
    );
  }

  const school = schoolQuery.data;
  const status = school.status?.trim();

  return (
    <Stack spacing={3}>
      <PageHeader
        title={school.name}
        description="School profile and contact details"
        breadcrumbs={[
          { label: "Schools", href: "/owner/schools" },
          { label: school.name },
        ]}
        actions={backButton}
      />

      <Card variant="outlined">
        <CardContent>
          <Stack spacing={3}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
              <BusinessIcon color="primary" sx={{ fontSize: 40 }} />
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="h5" component="h2">
                  {school.name}
                </Typography>
                {status && (
                  <Chip
                    size="small"
                    label={status}
                    color={status.toLowerCase() === "active" ? "success" : "default"}
                    sx={{ mt: 1, textTransform: "capitalize" }}
                  />
                )}
              </Box>
            </Box>

            <Divider />

            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" },
                gap: 3,
              }}
            >
              <DetailField label="School type" value={school.school_type} />
              <DetailField label="Address" value={school.address} />
              <DetailField label="Email" value={school.email} />
              <DetailField label="Phone" value={school.phone} />
            </Box>
          </Stack>
        </CardContent>
      </Card>
    </Stack>
  );
}
