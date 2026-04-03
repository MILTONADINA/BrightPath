import { Card } from "@/components/ui/card";
import Box from "@mui/material/Box";
import StarIcon from "@mui/icons-material/Star";

const Star = StarIcon;

const testimonials = [
  {
    name: "Dr. Amina Okafor",
    role: "Principal, Lagos International School",
    content: "BrightPath transformed how we manage our 800+ students. The offline capability is a game-changer for our region.",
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

export const IndexTestimonials = () => {
  return (
    <Box component="section" sx={{ borderBottom: 1, borderColor: 'divider', py: { md: 16 }, bgcolor: 'action.hover' }}>
      <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2 }}>
        <Box sx={{ mb: 8, textAlign: 'center' }}>
          <Box component="h2" sx={{ mb: 2, fontSize: { md: '2.25rem' }, fontWeight: 700, letterSpacing: '-0.025em' }}>
            Trusted by schools across Africa
          </Box>
          <Box component="p" sx={{ fontSize: '1.125rem', color: 'text.secondary' }}>
            See what educators are saying about BrightPath
          </Box>
        </Box>
        <Box sx={{ display: 'grid', gap: 4, maxWidth: '72rem', mx: 'auto', gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}>
          {testimonials.map((testimonial, index) => (
            <Card key={index} sx={{ p: 3, transition: 'all 300ms', '&:hover': { boxShadow: 6 }, animationDelay: `${index * 100}ms` }}>
              <Box sx={{ display: 'flex', gap: 0.5, mb: 2 }}>
                {Array.from({ length: testimonial.rating }).map((_, i) => (
                  <Star key={i} sx={{ height: 16, width: 16, color: 'warning.main', fill: 'currentColor' }} />
                ))}
              </Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 3, fontStyle: 'italic', lineHeight: 1.6 }}>
                "{testimonial.content}"
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Box sx={{ height: '40px', width: '40px', borderRadius: '9999px', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'primary.50' }}>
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
};
