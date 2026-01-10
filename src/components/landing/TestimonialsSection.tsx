/**
 * Testimonials Section Component
 * 
 * Social proof section with customer testimonials
 */
import { Card } from "@/components/ui/card";
import StarIcon from "@mui/icons-material/Star";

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
    <section className="border-b py-24 md:py-32 bg-muted/30">
      <div className="container mx-auto px-4">
        <div className="mb-16 text-center">
          <h2 className="mb-4 text-3xl font-bold tracking-tight md:text-4xl">
            Trusted by schools across Africa
          </h2>
          <p className="text-lg text-muted-foreground">
            See what educators are saying about SchoolHub
          </p>
        </div>
        <div className="grid gap-8 md:grid-cols-3 max-w-6xl mx-auto">
          {testimonials.map((testimonial, index) => (
            <Card key={testimonial.name} className="p-6 hover:shadow-lg transition-all duration-300 animate-fade-in" style={{ animationDelay: `${index * 100}ms` }}>
              <div className="flex gap-1 mb-4">
                {Array.from({ length: testimonial.rating }).map((_, i) => (
                  <Star key={`star-${i}`} className="h-4 w-4 fill-warning text-warning" />
                ))}
              </div>
              <p className="text-sm text-muted-foreground mb-6 leading-relaxed italic">
                "{testimonial.content}"
              </p>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                  <span className="text-sm font-semibold text-primary">
                    {testimonial.name.split(' ').map(n => n[0]).join('')}
                  </span>
                </div>
                <div>
                  <div className="font-semibold text-sm">{testimonial.name}</div>
                  <div className="text-xs text-muted-foreground">{testimonial.role}</div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
