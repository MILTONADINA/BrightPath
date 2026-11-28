/**
 * /tertiary/exams home: tab navigation plus one card per exam section.
 * Feature 87; release 1 enables none of these operations, so every write the
 * sections offer is refused by the backend until a grant source exists.
 */
import { Link as RouterLink } from "react-router-dom";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import { ExamsNavTabs } from "./ExamsNavTabs";
import { EXAM_SECTIONS } from "./ExamsNavTabs.helpers";
import { ExamOnlineOnlyNotice } from "./ExamStates";

export default function TertiaryExamsHome() {
  return (
    <Box component="main" sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h4" component="h1" sx={{ mb: 1 }}>
        Exams
      </Typography>
      <ExamsNavTabs title="Overview" />
      <ExamOnlineOnlyNotice />
      <Box
        component="ul"
        aria-label="Exam sections"
        sx={{
          listStyle: "none",
          p: 0,
          m: 0,
          display: "grid",
          gap: 2,
          gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", lg: "repeat(3, 1fr)" },
        }}
      >
        {EXAM_SECTIONS.map((section) => (
          <Box component="li" key={section.path}>
            <Card variant="outlined" sx={{ height: "100%" }}>
              <CardActionArea component={RouterLink} to={section.path} sx={{ height: "100%", minHeight: 48 }}>
                <CardContent>
                  <Typography variant="h6" component="h2">
                    {section.label}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {section.description}
                  </Typography>
                </CardContent>
              </CardActionArea>
            </Card>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
