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
    <section id="features" ref={featuresRef} className="border-b py-12 sm:py-16 md:py-24 lg:py-32">
      <div className="container mx-auto px-4 sm:px-6">
        <div className="mb-12 sm:mb-12 md:mb-16 max-w-3xl mx-auto text-center">
          <h2 className="mb-4 sm:mb-4 text-3xl sm:text-3xl md:text-4xl lg:text-5xl font-bold tracking-tight">
            Everything you need
          </h2>
          <p className="text-lg sm:text-lg md:text-xl text-muted-foreground px-4">
            Complete school management tools built for African institutions
          </p>
        </div>
        <div className="grid gap-6 sm:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 max-w-6xl mx-auto">
          {features.map((feature, index) => (
            <div
              key={feature.title}
              className={`group bg-card border rounded-xl sm:rounded-xl p-8 sm:p-8 transition-all duration-500 hover:shadow-xl hover:-translate-y-1 sm:hover:-translate-y-2 cursor-pointer touch-manipulation ${featuresVisible ? 'animate-fade-in' : 'opacity-0'
                }`}
              style={{ animationDelay: `${index * 100}ms` }}
            >
              <div className="mb-6 sm:mb-6 inline-flex items-center justify-center h-16 w-16 sm:h-14 sm:w-14 rounded-xl sm:rounded-xl bg-primary/10 text-primary transition-all duration-300 group-hover:bg-primary group-hover:text-primary-foreground group-hover:scale-110 group-hover:rotate-3 pointer-events-none">
                <feature.icon className="h-8 w-8 sm:h-7 sm:w-7 pointer-events-none" />
              </div>
              <h3 className="mb-3 sm:mb-3 text-xl sm:text-lg font-semibold">{feature.title}</h3>
              <p className="text-base sm:text-sm text-muted-foreground leading-relaxed">{feature.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
