import { useSearchParams, Link } from "react-router-dom";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import MailIcon from "@mui/icons-material/Mail";
import PhoneIcon from "@mui/icons-material/Phone";
import PlaceIcon from "@mui/icons-material/Place";
import SendIcon from "@mui/icons-material/Send";
import { Box } from "@mui/material";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useState } from "react";
import { toast } from "sonner";
import { submitContactForm } from "@/lib/api/contact";

export default function Contact() {
  const [searchParams] = useSearchParams();
  const type = searchParams.get("type") || "general";

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: type === "demo" ? "Demo Request" : type === "careers" ? "Career Inquiry" : "",
    message: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      await submitContactForm({
        name: formData.name,
        email: formData.email,
        subject: formData.subject,
        message: formData.message,
        type,
      });
      toast.success("Thank you for your message! We'll get back to you soon.");
      setFormData({ name: "", email: "", subject: "", message: "" });
    } catch {
      // Keep the form populated so the user can retry.
      toast.error("Sorry, we couldn't send your message. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const pageTitle = type === "demo"
    ? "Request a Demo"
    : type === "careers"
    ? "Careers"
    : "Contact Us";

  const pageDescription = type === "demo"
    ? "See BrightPath in action. Schedule a personalized demo with our team."
    : type === "careers"
    ? "Join our team and help transform education across Africa."
    : "Get in touch with our team. We're here to help.";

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
            <Box component="h1" sx={{ fontSize: '2.25rem', fontWeight: 700, mb: 2 }}>{pageTitle}</Box>
            <Box component="p" sx={{ fontSize: '1.125rem', color: 'text.secondary', maxWidth: '42rem', mx: 'auto' }}>
              {pageDescription}
            </Box>
          </Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(2, 1fr)' }, gap: 4 }}>
          <Card>
            <CardHeader>
              <CardTitle>Get in Touch</CardTitle>
              <CardDescription>
                We'd love to hear from you. Send us a message and we'll respond as soon as possible.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                  <MailIcon sx={{ color: 'primary.main', height: '20px', width: '20px', mt: 0.25 }} />
                  <Box>
                    <Box component="p" sx={{ fontWeight: 600 }}>Email</Box>
                    <Box component="a" href="mailto:miltonadina@gmail.com" sx={{ color: 'text.secondary' }}>
                      miltonadina@gmail.com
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

          <Card>
            <CardHeader>
              <CardTitle>Send us a Message</CardTitle>
              <CardDescription>
                Fill out the form below and we'll get back to you within 24 hours.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Box component="form" onSubmit={(e) => { void handleSubmit(e); }} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box>
                  <Label htmlFor="name">Name *</Label>
                  <Input
                    id="name"
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Your name"
                  />
                </Box>
                <Box>
                  <Label htmlFor="email">Email *</Label>
                  <Input
                    id="email"
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="your.email@example.com"
                  />
                </Box>
                <Box>
                  <Label htmlFor="subject">Subject *</Label>
                  <Input
                    id="subject"
                    type="text"
                    required
                    value={formData.subject}
                    onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                    placeholder="What is this regarding?"
                  />
                </Box>
                <Box>
                  <Label htmlFor="message">Message *</Label>
                  <Textarea
                    id="message"
                    required
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    placeholder="Tell us more..."
                    rows={5}
                  />
                </Box>
                <Button type="submit" sx={{ width: '100%' }} disabled={isSubmitting}>
                  {isSubmitting ? (
                    <>Sending...</>
                  ) : (
                    <>
                      <SendIcon sx={{ mr: 1, height: '16px', width: '16px' }} />
                      Send Message
                    </>
                  )}
                </Button>
              </Box>
            </CardContent>
          </Card>
        </Box>
        </Box>
      </Box>
    </Box>
  );
}
