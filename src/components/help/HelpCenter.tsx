/**
 * Help Center Component
 * Searchable documentation and help articles
 * Matches specification: Help center with searchable documentation
 */

import { useState } from "react";
import DescriptionIcon from "@mui/icons-material/Description";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import SearchIcon from "@mui/icons-material/Search";
import VideocamIcon from "@mui/icons-material/Videocam";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Box } from "@mui/material";

interface HelpArticle {
  id: string;
  title: string;
  description: string;
  category: string;
  tags: string[];
  content?: string;
  videoUrl?: string;
  externalLink?: string;
  type: "article" | "video" | "external";
}

const HELP_ARTICLES: HelpArticle[] = [
  {
    id: "getting-started",
    title: "Getting Started with SchoolHub",
    description: "Learn the basics of setting up your school on the platform",
    category: "Getting Started",
    tags: ["onboarding", "setup", "basics"],
    type: "article",
  },
  {
    id: "adding-students",
    title: "Adding Students to Your School",
    description: "Step-by-step guide to importing and managing student records",
    category: "Students",
    tags: ["students", "import", "bulk"],
    type: "article",
  },
  {
    id: "marking-attendance",
    title: "Marking Attendance",
    description: "How to mark attendance for your classes, including offline mode",
    category: "Attendance",
    tags: ["attendance", "offline", "classes"],
    type: "article",
  },
  {
    id: "grade-entry",
    title: "Entering Grades",
    description: "Complete guide to entering and managing student grades",
    category: "Grades",
    tags: ["grades", "assessments", "workflow"],
    type: "article",
  },
  {
    id: "payment-setup",
    title: "Setting Up M-Pesa Payments",
    description: "Configure M-Pesa integration for fee collection",
    category: "Payments",
    tags: ["mpesa", "payments", "integration"],
    type: "article",
  },
  {
    id: "sending-messages",
    title: "Sending Messages to Parents",
    description: "How to send SMS and WhatsApp messages to parents and students",
    category: "Communication",
    tags: ["sms", "whatsapp", "messaging"],
    type: "article",
  },
  {
    id: "video-tutorial",
    title: "Video Tutorial: Dashboard Overview",
    description: "Watch a 5-minute video tour of the main dashboard",
    category: "Tutorials",
    tags: ["video", "dashboard", "tutorial"],
    type: "video",
    videoUrl: "https://example.com/video/dashboard-overview",
  },
];

export function HelpCenter() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const categories = Array.from(new Set(HELP_ARTICLES.map((a) => a.category)));

  const filteredArticles = HELP_ARTICLES.filter((article) => {
    const matchesSearch =
      searchQuery === "" ||
      article.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      article.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      article.tags.some((tag) => tag.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesCategory = !selectedCategory || article.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Help Center</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          Find answers to common questions and learn how to use SchoolHub
        </Box>
      </Box>

      <Box sx={{ display: 'flex', gap: 2 }}>
        <Box sx={{ flex: 1 }}>
          <Box sx={{ position: 'relative' }}>
            <SearchIcon className="top-1/2 -translate-y-1/2" sx={{ position: 'absolute', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
            <Input
              placeholder="Search help articles..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              sx={{ pl: 5 }}
            />
          </Box>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            variant={selectedCategory === null ? "default" : "outline"}
            onClick={() => setSelectedCategory(null)}
          >
            All Categories
          </Button>
          {categories.map((category) => (
            <Button
              key={category}
              variant={selectedCategory === category ? "default" : "outline"}
              onClick={() => setSelectedCategory(category)}
            >
              {category}
            </Button>
          ))}
        </Box>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { lg: 'repeat(3, 1fr)' } }}>
        {filteredArticles.map((article) => (
          <Card
            key={article.id}
            className="hover:shadow-md transition-shadow" sx={{ cursor: 'pointer' }}
          >
            <CardHeader>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <Box sx={{ flex: 1 }}>
                  <CardTitle sx={{ fontSize: '1.125rem' }}>{article.title}</CardTitle>
                  <CardDescription sx={{ mt: 1 }}>{article.description}</CardDescription>
                </Box>
                {article.type === "video" && <VideocamIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />}
                {article.type === "external" && (
                  <OpenInNewIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
                )}
                {article.type === "article" && <DescriptionIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />}
              </Box>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Badge variant="outline">{article.category}</Badge>
                <Box sx={{ display: 'flex', gap: 0.5 }}>
                  {article.tags.slice(0, 2).map((tag) => (
                    <Badge key={tag} variant="secondary" sx={{ fontSize: '0.75rem' }}>
                      {tag}
                    </Badge>
                  ))}
                </Box>
              </Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      {filteredArticles.length === 0 && (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <SearchIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, color: 'text.secondary', opacity: 0.5 }} />
            <Box component="p" sx={{ color: 'text.secondary' }}>No articles found matching your search.</Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}

