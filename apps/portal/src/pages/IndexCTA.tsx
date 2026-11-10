import { RefObject } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import Box from "@mui/material/Box";
import { alpha } from "@mui/material/styles";
import SchoolIcon from "@mui/icons-material/School";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import {  } from "@mui/material";

const GraduationCap = SchoolIcon;
const ArrowRight = ArrowForwardIcon;
const TrendingUp = TrendingUpIcon;

interface IndexCTAProps {
  pricingRef: RefObject<HTMLDivElement>;
}

export const IndexCTA = ({ pricingRef }: IndexCTAProps) => {
  const navigate = useNavigate();

  return (
    <>
      {/* CTA Section */}
      <Box component="section" sx={{ borderBottom: 1, borderColor: 'divider', py: { md: 16 }, background: (theme) => `linear-gradient(to bottom right, ${alpha(theme.palette.primary.main, 0.05)}, ${alpha(theme.palette.action.selected, 0.05)}, ${alpha(theme.palette.primary.main, 0.05)})` }}>
        <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2 }}>
          <Box sx={{ mx: 'auto', maxWidth: '48rem', textAlign: 'center' }}>
            <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, px: 2, py: 1, borderRadius: '9999px', color: 'primary.main', fontSize: '0.875rem', fontWeight: 500, mb: 3, bgcolor: 'primary.50' }}>
              <TrendingUp sx={{ height: 16, width: 16 }} />
              Join 500+ schools already using BrightPath
            </Box>
            <Box component="h2" sx={{ mb: 3, fontSize: { xs: '2.25rem', md: '3rem', lg: '3.75rem' }, fontWeight: 700, letterSpacing: '-0.025em' }}>
              Ready to transform your school?
            </Box>
            <Box component="p" sx={{ mb: 5, fontSize: '1.25rem', color: 'text.secondary', maxWidth: '2xl', mx: 'auto' }}>
              Start free today. No credit card required. Set up in minutes.
            </Box>
            <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 2, justifyContent: 'center' }}>
              <Button
                size="lg"
                type="button"
                sx={{ height: 56, px: 5, fontSize: '1rem', fontWeight: 600, boxShadow: 2, transition: 'all 150ms', minHeight: '56px' }}
                onClick={() => { void navigate("/school-admin/signup"); /* void: router navigation does not reject unhandled */ }}
              >
                Start Free Trial
                <ArrowRight sx={{ ml: 1, height: 20, width: 20 }} />
              </Button>
              <Button
                size="lg"
                variant="outline"
                type="button"
                sx={{ height: 56, px: 5, fontSize: '1rem', fontWeight: 600, minHeight: '56px', border: '2px solid' }}
                onClick={() => {
                  pricingRef.current?.scrollIntoView({ behavior: 'smooth' });
                }}
              >
                View Pricing
              </Button>
            </Box>
          </Box>
        </Box>
      </Box>

      {/* Footer */}
      <Box component="footer" sx={{ py: { md: 10 } }}>
        <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2 }}>
          <Box sx={{ display: 'grid', gap: { xs: 4, md: 6 }, maxWidth: '72rem', mx: 'auto', gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
            <Box>
              <Box sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box sx={{ display: 'flex', height: '28px', width: '28px', alignItems: 'center', justifyContent: 'center', borderRadius: '6px', bgcolor: 'text.primary' }}>
                  <GraduationCap sx={{ height: 16, width: 16, color: 'background.default' }} />
                </Box>
                <Box component="span" sx={{ fontWeight: 600 }}>BrightPath</Box>
              </Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', lineHeight: 1.6 }}>
                Modern school management for Africa
              </Box>
            </Box>
            <Box>
              <Box component="h4" sx={{ mb: 2, fontSize: '0.875rem', fontWeight: 600 }}>Product</Box>
              <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, fontSize: '0.875rem', color: 'text.secondary' }}>
                <li><Box component="a" href="#features" sx={{ transition: 'all 150ms', '&:hover': { color: 'text.primary' } }}>Features</Box></li>
                <li><Box component="a" href="#pricing" sx={{ transition: 'all 150ms', '&:hover': { color: 'text.primary' } }}>Pricing</Box></li>
                <li><Box component="a" href="/contact?type=demo" sx={{ transition: 'all 150ms', '&:hover': { color: 'text.primary' } }}>Demo</Box></li>
              </Box>
            </Box>
            <Box>
              <Box component="h4" sx={{ mb: 2, fontSize: '0.875rem', fontWeight: 600 }}>Company</Box>
              <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, fontSize: '0.875rem', color: 'text.secondary' }}>
                <li><Box component="a" href="/contact?type=about" sx={{ transition: 'all 150ms', '&:hover': { color: 'text.primary' } }}>About</Box></li>
                <li><Box component="a" href="/contact" sx={{ transition: 'all 150ms', '&:hover': { color: 'text.primary' } }}>Contact</Box></li>
                <li><Box component="a" href="/contact?type=careers" sx={{ transition: 'all 150ms', '&:hover': { color: 'text.primary' } }}>Careers</Box></li>
              </Box>
            </Box>
            <Box>
              <Box component="h4" sx={{ mb: 2, fontSize: '0.875rem', fontWeight: 600 }}>Legal</Box>
              <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, fontSize: '0.875rem', color: 'text.secondary' }}>
                <li><Box component="a" href="/privacy" sx={{ transition: 'all 150ms', '&:hover': { color: 'text.primary' } }}>Privacy</Box></li>
                <li><Box component="a" href="/terms" sx={{ transition: 'all 150ms', '&:hover': { color: 'text.primary' } }}>Terms</Box></li>
                <li><Box component="a" href="/security-info" sx={{ transition: 'all 150ms', '&:hover': { color: 'text.primary' } }}>Security</Box></li>
              </Box>
            </Box>
          </Box>
          <Box sx={{ mt: 8, borderTop: 1, borderColor: 'divider', pt: 4, fontSize: '0.875rem', color: 'text.secondary', textAlign: 'center', maxWidth: '72rem', mx: 'auto' }}>
            © 2025 BrightPath. All rights reserved.
          </Box>
        </Box>
      </Box>
    </>
  );
};
