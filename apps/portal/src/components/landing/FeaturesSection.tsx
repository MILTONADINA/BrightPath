/**
 * Features Section Component
 * 
 * Grid of feature cards for landing page
 */
import { useRef, useEffect, useState } from "react";
import PeopleIcon from "@mui/icons-material/People";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import BarChartIcon from "@mui/icons-material/BarChart";
import ShieldIcon from "@mui/icons-material/Shield";
import LanguageIcon from "@mui/icons-material/Language";
import type { SvgIconComponent } from "@mui/icons-material";
import { Box } from "@mui/material";

// Icon aliases
const Users = PeopleIcon;
const BookOpen = MenuBookIcon;
const CreditCard = CreditCardIcon;
const BarChart3 = BarChartIcon;
const Shield = ShieldIcon;
const Globe = LanguageIcon;

interface Feature {
  icon: SvgIconComponent;
  title: string;
  description: string;
}

const features: Feature[] = [
  {
    icon: Users,
    title: "Student & Staff Management",
    description: "Comprehensive profiles, admissions, and HR management in one place"
  },
  {
    icon: BookOpen,
    title: "Academic Excellence",
    description: "Grades, exams, timetables, and assignments with powerful analytics"
  },
  {
    icon: CreditCard,
    title: "Smart Fee Management",
    description: "M-Pesa, MTN, Airtel Money integration with automated invoicing"
  },
  {
    icon: BarChart3,
    title: "Advanced Analytics",
    description: "Real-time insights into performance, attendance, and finances"
  },
  {
    icon: Shield,
    title: "Enterprise Security",
    description: "Bank-level encryption, 2FA, and role-based access control"
  },
  {
    icon: Globe,
    title: "Works Offline",
    description: "PWA technology ensures access even with poor connectivity"
  }
];

export function FeaturesSection() {
  const featuresRef = useRef<HTMLDivElement>(null);
  const [featuresVisible, setFeaturesVisible] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setFeaturesVisible(true);
        }
      },
      { threshold: 0.1 }
    );

    if (featuresRef.current) {
      observer.observe(featuresRef.current);
    }

    return () => observer.disconnect();
  }, []);

  return (
    <Box component="section" id="features" ref={featuresRef} sx={{ borderBottom: 1, borderColor: 'divider', py: { lg: 16 } }}>
      <Box sx={{ mx: 'auto', px: { sm: 3 }, maxWidth: '1280px' }}>
        <Box sx={{ mb: { md: 8 }, maxWidth: '3xl', mx: 'auto', textAlign: 'center' }}>
          <Box component="h2" sx={{ mb: { sm: 2 }, fontSize: { md: '2.25rem', lg: '3rem' }, fontWeight: 700, letterSpacing: '-0.025em' }}>
            Everything you need
          </Box>
          <Box component="p" sx={{ fontSize: { md: '1.25rem' }, color: 'text.secondary', px: 2 }}>
            Complete school management tools built for African institutions
          </Box>
        </Box>
        <Box sx={{ display: 'grid', gap: { sm: 3 }, gridTemplateColumns: { lg: 'repeat(3, 1fr)' }, maxWidth: '6xl', mx: 'auto' }}>
          {features.map((feature, index) => (
            <Box
              key={feature.title}
              sx={{
                bgcolor: 'background.paper',
                border: 1,
                borderColor: 'divider',
                borderRadius: 3,
                p: { xs: 4, sm: 4 },
                transition: 'all 500ms',
                cursor: 'pointer',
                opacity: featuresVisible ? 1 : 0,
                '&:hover': { boxShadow: 6, transform: 'translateY(-8px)' },
              }}
              style={{ animationDelay: `${index * 100}ms` }}
            >
              <Box sx={{ mb: { sm: 3 }, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', height: { sm: 56 }, width: { sm: 56 }, borderRadius: { sm: 3 }, color: 'primary.main', bgcolor: 'primary.light', transition: 'all 300ms', pointerEvents: 'none', opacity: 0.9 }}>
                <feature.icon sx={{ height: { sm: 28 }, width: { sm: 28 }, pointerEvents: 'none' }} />
              </Box>
              <Box component="h3" sx={{ mb: { sm: 1.5 }, fontSize: { sm: '1.125rem' }, fontWeight: 600 }}>{feature.title}</Box>
              <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary', lineHeight: 1.625 }}>{feature.description}</Box>
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
}
