import { Link } from "react-router-dom";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import MailIcon from "@mui/icons-material/Mail";
import PhoneIcon from "@mui/icons-material/Phone";
import PlaceIcon from "@mui/icons-material/Place";
import { Box } from "@mui/material";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const CONTACT_EMAIL = "miltonadina@gmail.com";

// LB-08 interim Option A (OWNER-LEGAL-001): the public contact form is paused.
// The backend refuses POST /contact with 410 CONTACT_FORM_PAUSED, so this page
// renders no form and makes no request. Email is the only contact path.
export default function Contact() {
  return (
    <Box sx={{ minHeight: '100vh' }}>
      <Box sx={{ maxWidth: '56rem', mx: 'auto', px: 3, py: 5 }}>
        <Button
          variant="ghost"
          sx={{ mb: 5, minHeight: '56px' }}
          asChild
        >
          <Link to="/">
            <ArrowBackIcon sx={{ mr: 1.5, height: '24px', width: '24px' }} />
            <Box component="span" sx={{ fontSize: '1.125rem' }}>Back to Home</Box>
          </Link>
        </Button>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <Box sx={{ textAlign: 'center' }}>
            <Box component="h1" sx={{ fontSize: '2.25rem', fontWeight: 700, mb: 2 }}>Contact Us</Box>
            <Box component="p" sx={{ fontSize: '1.125rem', color: 'text.secondary', maxWidth: '42rem', mx: 'auto' }}>
              Get in touch with our team. We're here to help.
            </Box>
          </Box>

          <Card>
            <CardHeader>
              <CardTitle>Contact form paused</CardTitle>
              <CardDescription>
                The online contact form is temporarily unavailable. Please email us at the address below.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                  <MailIcon sx={{ color: 'primary.main', height: '20px', width: '20px', mt: 0.25 }} />
                  <Box>
                    <Box component="p" sx={{ fontWeight: 600 }}>Email</Box>
                    <Box component="a" href={`mailto:${CONTACT_EMAIL}`} sx={{ color: 'text.secondary' }}>
                      {CONTACT_EMAIL}
                    </Box>
                  </Box>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                  <PhoneIcon sx={{ color: 'primary.main', height: '20px', width: '20px', mt: 0.25 }} />
                  <Box>
                    <Box component="p" sx={{ fontWeight: 600 }}>Phone</Box>
                    <Box component="p" sx={{ color: 'text.secondary' }}>+254 700 000 000</Box>
                  </Box>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                  <PlaceIcon sx={{ color: 'primary.main', height: '20px', width: '20px', mt: 0.25 }} />
                  <Box>
                    <Box component="p" sx={{ fontWeight: 600 }}>Address</Box>
                    <Box component="p" sx={{ color: 'text.secondary' }}>Nairobi, Kenya</Box>
                  </Box>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Box>
      </Box>
    </Box>
  );
}
