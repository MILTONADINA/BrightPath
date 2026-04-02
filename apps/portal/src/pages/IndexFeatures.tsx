import { RefObject } from "react";
import Box from "@mui/material/Box";
import PeopleIcon from "@mui/icons-material/People";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import BarChartIcon from "@mui/icons-material/BarChart";
import ShieldIcon from "@mui/icons-material/Shield";
import PublicIcon from "@mui/icons-material/Public";

const Users = PeopleIcon;
const BookOpen = MenuBookIcon;
const CreditCard = CreditCardIcon;
const BarChart3 = BarChartIcon;
const Shield = ShieldIcon;
const Globe = PublicIcon;

const features = [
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

interface IndexFeaturesProps {
  featuresRef: RefObject<HTMLDivElement>;
  featuresVisible: boolean;
}

export const IndexFeatures = ({ featuresRef, featuresVisible }: IndexFeaturesProps) => {
  return (
    <Box component="section" id="features" ref={featuresRef} sx={{ borderBottom: 1, borderColor: 'divider', py: { lg: 16 } }}>
      <Box sx={{ maxWidth: 'lg', mx: 'auto', px: { xs: 2, sm: 3 } }}>
        <Box sx={{ mb: { xs: 6, md: 8 }, maxWidth: '48rem', mx: 'auto', textAlign: 'center' }}>
          <Box component="h2" sx={{ mb: { sm: 2 }, fontSize: { md: '2.25rem', lg: '3rem' }, fontWeight: 700, letterSpacing: '-0.025em' }}>
            Everything you need
          </Box>
          <Box component="p" sx={{ fontSize: { md: '1.25rem' }, color: 'text.secondary', px: 2 }}>
            Complete school management tools built for African institutions
          </Box>
        </Box>
        <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', lg: 'repeat(3, 1fr)' }, maxWidth: '72rem', mx: 'auto' }}>
          {features.map((feature, index) => (
            <Box
              key={index}
              sx={{ bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: '12px', p: { xs: 4, sm: 4 }, transition: 'all 500ms', '&:hover': { boxShadow: 6 }, cursor: 'pointer', opacity: featuresVisible ? 1 : 0, animationDelay: `${index * 100}ms` }}
            >
              <Box sx={{ mb: 3, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', height: { xs: '64px', sm: 56 }, width: { xs: '64px', sm: 56 }, borderRadius: { xs: '12px', sm: 3 }, bgcolor: 'primary.50', color: 'primary.main', pointerEvents: 'none', transition: 'all 150ms' }}>
                <feature.icon sx={{ height: { sm: 28 }, width: { sm: 28 }, pointerEvents: 'none' }} />
              </Box>
              <Box component="h3" sx={{ mb: { sm: 1.5 }, fontSize: { sm: '1.125rem' }, fontWeight: 600 }}>{feature.title}</Box>
              <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary', lineHeight: 1.6 }}>{feature.description}</Box>
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
};
