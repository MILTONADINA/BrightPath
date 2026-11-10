import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { NavBar } from "@/components/shared/NavBar";
import { EnvironmentSetupBanner } from "@/components/setup/EnvironmentSetupBanner";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { alpha } from "@mui/material/styles";
import SchoolIcon from "@mui/icons-material/School";
import CloseIcon from "@mui/icons-material/Close";
import MenuIcon from "@mui/icons-material/Menu";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import {  } from "@mui/material";

const GraduationCap = SchoolIcon;
const X = CloseIcon;
const Menu = MenuIcon;
const ArrowRight = ArrowForwardIcon;
const CheckCircle2 = CheckCircleIcon;

interface IndexHeroProps {
  scrolled: boolean;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
}

export const IndexHero = ({ scrolled, mobileMenuOpen, setMobileMenuOpen }: IndexHeroProps) => {
  const navigate = useNavigate();

  return (
    <>
      <Typography variant="h1" sx={{ position: 'absolute', width: '1px', height: '1px', p: 0, m: '-1px', overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', border: 0 }}>BrightPath - Modern School Management for Africa</Typography>
      {/* Development Mode Banner */}
      <EnvironmentSetupBanner />
      {/* Navigation */}
      <NavBar scrolled={scrolled}>
        <Box sx={{ maxWidth: 'lg', mx: 'auto', px: { xs: 2, sm: 3 } }}>
          <Box sx={{ display: 'flex', height: { xs: '72px', sm: 64 }, alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 } }}>
              <Box sx={{ display: 'flex', height: { xs: '40px', sm: 28 }, width: { xs: '40px', sm: 28 }, alignItems: 'center', justifyContent: 'center', borderRadius: '6px', bgcolor: 'text.primary' }}>
                <GraduationCap sx={{ height: { sm: 16 }, width: { sm: 16 }, color: 'background.default' }} />
              </Box>
              <Box component="span" sx={{ fontSize: { sm: '1rem' }, fontWeight: 600 }}>BrightPath</Box>
            </Box>

            {/* Desktop Navigation */}
            <Box sx={{ display: { xs: 'none', md: 'flex' }, alignItems: 'center', gap: { xs: 2.5, lg: 3 } }}>
              <Box component="a" href="#features" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary', transition: 'all 150ms', minHeight: '44px', display: 'flex', alignItems: 'center', '&:hover': { color: 'text.primary' } }}>
                Features
              </Box>
              <Box component="a" href="#pricing" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary', transition: 'all 150ms', minHeight: '44px', display: 'flex', alignItems: 'center', '&:hover': { color: 'text.primary' } }}>
                Pricing
              </Box>
              <Box component="a" href="#about" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary', transition: 'all 150ms', minHeight: '44px', display: 'flex', alignItems: 'center', '&:hover': { color: 'text.primary' } }}>
                About
              </Box>
              <Button variant="ghost" size="sm" onClick={() => { void navigate("/auth"); }} sx={{ minHeight: { sm: '44px' } }}>
                Sign in
              </Button>
              <Button size="sm" onClick={() => { void navigate("/school-admin/signup"); }} sx={{ minHeight: { sm: '44px' } }}>
                Sign up
              </Button>
            </Box>

            {/* Mobile Menu Button */}
            <Box component="button"
              sx={{ display: 'flex', minHeight: '48px', minWidth: '48px', alignItems: 'center', justifyContent: 'center' }}
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X sx={{ height: { sm: 20 }, width: { sm: 20 } }} /> : <Menu sx={{ height: { sm: 20 }, width: { sm: 20 } }} />}
            </Box>
          </Box>
        </Box>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <Box sx={{ borderTop: 1, borderColor: 'divider', bgcolor: 'background.default', p: { xs: 2.5, sm: 2 }, position: 'relative', zIndex: 50, display: { md: 'none' } }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1.5, sm: 1 } }}>
              <Box component="a" href="#features" sx={{ fontSize: { sm: '0.875rem' }, py: { sm: 1.5 }, minHeight: { sm: '44px' }, display: 'flex', alignItems: 'center' }} onClick={() => setMobileMenuOpen(false)}>Features</Box>
              <Box component="a" href="#pricing" sx={{ fontSize: { sm: '0.875rem' }, py: { sm: 1.5 }, minHeight: { sm: '44px' }, display: 'flex', alignItems: 'center' }} onClick={() => setMobileMenuOpen(false)}>Pricing</Box>
              <Box component="a" href="#about" sx={{ fontSize: { sm: '0.875rem' }, py: { sm: 1.5 }, minHeight: { sm: '44px' }, display: 'flex', alignItems: 'center' }} onClick={() => setMobileMenuOpen(false)}>About</Box>
              <Button variant="ghost" size="sm" sx={{ width: '100%', justifyContent: 'flex-start', minHeight: { sm: '44px' }, fontSize: { sm: '1rem' } }} onClick={() => { void navigate("/auth"); setMobileMenuOpen(false); }}>
                Sign in
              </Button>
              <Button size="sm" sx={{ width: '100%', minHeight: { sm: '44px' }, fontSize: { sm: '1rem' } }} onClick={() => { void navigate("/school-admin/signup"); setMobileMenuOpen(false); }}>
                Sign up
              </Button>
            </Box>
          </Box>
        )}
      </NavBar>

      {/* Hero Section */}
      <Box component="section" sx={{ position: 'relative', overflow: 'hidden', borderBottom: 1, borderColor: 'divider', background: (theme) => `linear-gradient(to bottom, ${theme.palette.background.default}, ${theme.palette.background.default}, ${alpha(theme.palette.action.hover, 0.2)})` }}>
        <Box sx={{ position: 'absolute', inset: 0, opacity: 0.02 }}/>
        <Box sx={{ maxWidth: 'lg', mx: 'auto', px: { xs: 2, sm: 3 }, position: 'relative', py: { xs: 8, lg: 20 } }}>
          <Box sx={{ mx: 'auto', maxWidth: '72rem', textAlign: 'center' }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 3, sm: 4 }, alignItems: 'center' }}>
              <Box component="h1" sx={{ fontSize: { sm: '2.25rem', md: '3rem', lg: '4.5rem', xl: '6rem' }, fontWeight: 700, letterSpacing: '-0.025em', lineHeight: 1.2 }}>
                Modern School
                <Box component="br" sx={{ display: { sm: 'block' } }} />
                <Box component="span" sx={{ display: { sm: 'inline' } }}> </Box>management for
                <br />
                <Box component="span" sx={{ background: (theme) => `linear-gradient(to right, ${theme.palette.primary.main}, ${theme.palette.action.selected}, ${theme.palette.primary.main})`, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
                  Africa
                </Box>
              </Box>
              <Box component="p" sx={{ maxWidth: '2xl', fontSize: { lg: '1.5rem' }, color: 'text.secondary', px: 2, lineHeight: 1.6 }}>
                Complete platform for student records, academic tracking, fee management,
                and real-time analytics. Built for reliability, works offline.
              </Box>
              <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { sm: 'center' }, gap: 2, justifyContent: 'center', width: { xs: '100%', sm: 'auto' }, px: 2 }}>
                <Button
                  size="lg"
                  sx={{ height: { sm: 56 }, px: { sm: 5 }, fontSize: { sm: '1rem' }, fontWeight: 600, boxShadow: 2, transition: 'all 150ms', minHeight: { sm: '44px' }, width: { sm: 'auto' } }}
                  onClick={() => { void navigate("/school-admin/signup"); }}
                >
                  Get Started Free
                  <ArrowRight sx={{ ml: { sm: 1 }, height: { sm: 20 }, width: { sm: 20 } }} />
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  sx={{ height: { sm: 56 }, px: { sm: 5 }, fontSize: { sm: '1rem' }, fontWeight: 600, transition: 'all 150ms', minHeight: { sm: '44px' }, width: { sm: 'auto' }, border: '2px solid' }}
                  onClick={() => { void navigate("/auth"); }}
                >
                  Sign in
                </Button>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 2.5, fontSize: '0.875rem', color: 'text.secondary', px: 2 }}>
                <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, fontWeight: 500 }}>
                  <CheckCircle2 sx={{ height: { sm: 16 }, width: { sm: 16 }, color: 'success.main', flexShrink: 0 }} />
                  Free up to 50 students
                </Box>
                <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, fontWeight: 500 }}>
                  <CheckCircle2 sx={{ height: { sm: 16 }, width: { sm: 16 }, color: 'success.main', flexShrink: 0 }} />
                  No credit card required
                </Box>
                <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, fontWeight: 500 }}>
                  <CheckCircle2 sx={{ height: { sm: 16 }, width: { sm: 16 }, color: 'success.main', flexShrink: 0 }} />
                  Works offline
                </Box>
              </Box>

              {/* Trust indicators */}
              <Box sx={{ mt: { xs: 5, sm: 6 }, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: { xs: 3, md: 6 }, width: '100%', px: 2 }}>
                <Box sx={{ textAlign: 'center' }}>
                  <Box sx={{ fontSize: { xs: '1.875rem', md: '2.25rem' }, fontWeight: 700, color: 'text.primary', mb: { xs: 1, sm: 0.5 } }}>500+</Box>
                  <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Schools</Box>
                </Box>
                <Box sx={{ textAlign: 'center', borderLeft: 1, borderRight: 1, borderColor: 'divider' }}>
                  <Box sx={{ fontSize: { xs: '1.875rem', md: '2.25rem' }, fontWeight: 700, color: 'text.primary', mb: { xs: 1, sm: 0.5 } }}>50K+</Box>
                  <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Students</Box>
                </Box>
                <Box sx={{ textAlign: 'center' }}>
                  <Box sx={{ fontSize: { xs: '1.875rem', md: '2.25rem' }, fontWeight: 700, color: 'text.primary', mb: { xs: 1, sm: 0.5 } }}>99.9%</Box>
                  <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Uptime</Box>
                </Box>
              </Box>
            </Box>
          </Box>
        </Box>
      </Box>
    </>
  );
};
