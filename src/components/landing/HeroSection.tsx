/**
 * Hero Section Component
 * 
 * Landing page hero with headline, CTAs, and trust indicators
 */
import { useNavigate } from "react-router-dom";
import ArrowRightIcon from "@mui/icons-material/ArrowRight";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { Button } from "@/components/ui/button";
import { Box } from "@mui/material";

const ArrowRight = ArrowRightIcon;
const CheckCircle2 = CheckCircleIcon;

export function HeroSection() {
  const navigate = useNavigate();

  return (
    <Box component="section" sx={{ position: 'relative', overflow: 'hidden', borderBottom: 1, borderColor: 'divider', background: 'linear-gradient(to bottom, var(--background), var(--background), var(--muted))' }}>
      <Box sx={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, opacity: 0.02 }} />
      <Box sx={{ position: 'relative', mx: 'auto', px: { sm: 3 }, py: { lg: 20 }, maxWidth: 'lg' }}>
        <Box sx={{ mx: 'auto', maxWidth: '6xl', textAlign: 'center' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: { sm: 4 }, alignItems: 'center' }}>
            <Box component="h1" sx={{ fontSize: { xs: '2.25rem', md: '3rem', lg: '4.5rem', xl: '6rem' }, fontWeight: 700, letterSpacing: '-0.025em', lineHeight: 1.1 }}>
              Modern School
              <Box component="br" sx={{ display: { sm: 'block' } }} />
              <Box component="span" sx={{ display: { sm: 'inline' } }}> </Box>management for
              <br />
              <Box component="span" sx={{ background: 'linear-gradient(to right, var(--primary), var(--accent), var(--primary))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
                Africa
              </Box>
            </Box>
            <Box component="p" sx={{ maxWidth: '2xl', fontSize: { lg: '1.5rem' }, color: 'text.secondary', px: 2, lineHeight: 1.625 }}>
              Complete platform for student records, academic tracking, fee management,
              and real-time analytics. Built for reliability, works offline.
            </Box>
            <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 2, alignItems: { sm: 'center' }, justifyContent: 'center', width: { sm: 'auto' }, px: 2 }}>
              <Button
                size="lg"
                className="hover:shadow-lg duration-200 group sm:touch-target-sm" sx={{ height: { sm: 56 }, px: { sm: 5 }, fontSize: { sm: '1rem' }, fontWeight: 600, boxShadow: 2, transition: 'all 150ms', minHeight: '64px', width: { sm: 'auto' } }}
                onClick={() => navigate("/school-admin/signup")}
              >
                Get Started Free
                <ArrowRight className="group-hover:translate-x-1 transition-transform" sx={{ ml: { sm: 1 }, height: { sm: 20 }, width: { sm: 20 } }} />
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="border-2 hover:bg-muted/50 duration-200 sm:touch-target-sm" sx={{ height: { sm: 56 }, px: { sm: 5 }, fontSize: { sm: '1rem' }, fontWeight: 600, transition: 'all 150ms', minHeight: '64px', width: { sm: 'auto' } }}
                onClick={() => navigate("/auth")}
              >
                Sign in
              </Button>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 2.5, columnGap: { sm: 4 }, rowGap: { sm: 1.5 }, fontSize: { sm: '0.875rem' }, color: 'text.secondary', px: 2 }}>
              <Box component="span"  sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, fontWeight: 500, minHeight: '48px' }}>
                <CheckCircle2 sx={{ height: { sm: 16 }, width: { sm: 16 }, color: 'success.main', flexShrink: 0 }} />
                Free up to 50 students
              </Box>
              <Box component="span"  sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, fontWeight: 500, minHeight: '48px' }}>
                <CheckCircle2 sx={{ height: { sm: 16 }, width: { sm: 16 }, color: 'success.main', flexShrink: 0 }} />
                No credit card required
              </Box>
              <Box component="span"  sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, fontWeight: 500, minHeight: '48px' }}>
                <CheckCircle2 sx={{ height: { sm: 16 }, width: { sm: 16 }, color: 'success.main', flexShrink: 0 }} />
                Works offline
              </Box>
            </Box>

            {/* Trust indicators */}
            <Box sx={{ mt: { sm: 6 }, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: { md: 6 }, width: '100%', px: 2 }}>
              <Box sx={{ textAlign: 'center' }}>
                <Box sx={{ fontSize: { md: '2.25rem' }, fontWeight: 700, color: 'text.primary', mb: { sm: 0.5 } }}>500+</Box>
                <Box sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>Schools</Box>
              </Box>
              <Box sx={{ textAlign: 'center', borderLeft: 1, borderRight: 1, borderColor: 'divider' }}>
                <Box sx={{ fontSize: { md: '2.25rem' }, fontWeight: 700, color: 'text.primary', mb: { sm: 0.5 } }}>50K+</Box>
                <Box sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>Students</Box>
              </Box>
              <Box sx={{ textAlign: 'center' }}>
                <Box sx={{ fontSize: { md: '2.25rem' }, fontWeight: 700, color: 'text.primary', mb: { sm: 0.5 } }}>99.9%</Box>
                <Box sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>Uptime</Box>
              </Box>
            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
