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
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Help Center</h1>
        <p className="text-muted-foreground">
          Find answers to common questions and learn how to use SchoolHub
        </p>
      </div>

      <div className="flex gap-4">
        <div className="flex-1">
          <div className="relative">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search help articles..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>
        <div className="flex gap-2">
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
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filteredArticles.map((article) => (
          <Card
            key={article.id}
            className="cursor-pointer hover:shadow-md transition-shadow"
          >
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <CardTitle className="text-lg">{article.title}</CardTitle>
                  <CardDescription className="mt-2">{article.description}</CardDescription>
                </div>
                {article.type === "video" && <VideocamIcon className="h-5 w-5 text-primary" />}
                {article.type === "external" && (
                  <OpenInNewIcon className="h-5 w-5 text-muted-foreground" />
                )}
                {article.type === "article" && <DescriptionIcon className="h-5 w-5 text-muted-foreground" />}
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <Badge variant="outline">{article.category}</Badge>
                <div className="flex gap-1">
                  {article.tags.slice(0, 2).map((tag) => (
                    <Badge key={tag} variant="secondary" className="text-xs">
                      {tag}
                    </Badge>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {filteredArticles.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <SearchIcon className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
            <p className="text-muted-foreground">No articles found matching your search.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

