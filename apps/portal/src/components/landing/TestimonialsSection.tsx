/**
 * Testimonials Section Component
 * 
 * Social proof section with customer testimonials
 */
import { Card } from "@/components/ui/card";
import StarIcon from "@mui/icons-material/Star";
import { Box } from "@mui/material";

const Star = StarIcon;

interface Testimonial {
  name: string;
  role: string;
  content: string;
  rating: number;
}

const testimonials: Testimonial[] = [
  {
    name: "Dr. Amina Okafor",
    role: "Principal, Lagos International School",
    content: "SchoolHub transformed how we manage our 800+ students. The offline capability is a game-changer for our region.",
    rating: 5
  },
  {
    name: "John Kamau",
    role: "Administrator, Nairobi Academy",
    content: "The fee management with M-Pesa integration saved us countless hours. Student tracking is seamless and intuitive.",
    rating: 5
  },
  {
    name: "Sarah Ndlovu",
    role: "Finance Director, Cape Town College",
    content: "Best investment we've made. The analytics help us make data-driven decisions. Support team is exceptional.",
    rating: 5
  }
];

export function TestimonialsSection() {
  return (
    <Box component="section" sx={{ bgcolor: 'action.hover', borderBottom: 1, borderColor: 'divider', py: { md: 16 } }}>
      <Box sx={{ mx: 'auto', px: 2, maxWidth: '1280px' }}>
        <Box sx={{ mb: 8, textAlign: 'center' }}>
          <Box component="h2" sx={{ mb: 2, fontSize: { md: '2.25rem' }, fontWeight: 700, letterSpacing: '-0.025em' }}>
            Trusted by schools across Africa
          </Box>
          <Box component="p" sx={{ fontSize: '1.125rem', color: 'text.secondary' }}>
            See what educators are saying about SchoolHub
          </Box>
        </Box>
        <Box sx={{ display: 'grid', gap: 4, gridTemplateColumns: { md: 'repeat(3, 1fr)' }, maxWidth: '6xl', mx: 'auto' }}>
          {testimonials.map((testimonial, index) => (
            <Card key={testimonial.name} sx={{ p: 3, transition: 'all 300ms', '&:hover': { boxShadow: 6 } }} style={{ animationDelay: `${index * 100}ms` }}> // dynamic
              <Box sx={{ display: 'flex', gap: 0.5, mb: 2 }}>
                {Array.from({ length: testimonial.rating }).map((_, i) => (
                  <Star key={`star-${i}`} sx={{ height: 16, width: 16, color: 'warning.main' }} />
                ))}
              </Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 3, fontStyle: 'italic', lineHeight: 1.625 }}>
                "{testimonial.content}"
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Box sx={{ height: 40, width: 40, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'primary.light', opacity: 0.85 }}>
                  <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 600, color: 'primary.main' }}>
                    {testimonial.name.split(' ').map(n => n[0]).join('')}
                  </Box>
                </Box>
                <Box>
                  <Box sx={{ fontWeight: 600, fontSize: '0.875rem' }}>{testimonial.name}</Box>
                  <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{testimonial.role}</Box>
                </Box>
              </Box>
            </Card>
          ))}
        </Box>
      </Box>
    </Box>
  );
}
