# Design System

## Color Palette

### Primary Colors

```css
--primary: hsl(221, 83%, 53%); /* Blue */
--primary-foreground: hsl(0, 0%, 100%);
```

### Semantic Colors

```css
--success: hsl(142, 76%, 36%); /* Green */
--warning: hsl(38, 92%, 50%); /* Orange */
--destructive: hsl(0, 84%, 60%); /* Red */
--info: hsl(199, 89%, 48%); /* Cyan */
```

### Neutral Colors

```css
--background: hsl(0, 0%, 100%);
--foreground: hsl(222, 84%, 5%);
--muted: hsl(210, 40%, 96%);
--border: hsl(214, 32%, 91%);
```

## Typography

### Font Stack

```css
font-family: "Inter", system-ui, -apple-system, sans-serif;
```

### Scale

| Level | Size     | Weight | Usage           |
| ----- | -------- | ------ | --------------- |
| h1    | 2.25rem  | 700    | Page titles     |
| h2    | 1.875rem | 600    | Section headers |
| h3    | 1.5rem   | 600    | Card headers    |
| body  | 1rem     | 400    | Body text       |
| small | 0.875rem | 400    | Captions        |

## Spacing

```css
--spacing-1: 0.25rem; /* 4px */
--spacing-2: 0.5rem; /* 8px */
--spacing-3: 0.75rem; /* 12px */
--spacing-4: 1rem; /* 16px */
--spacing-6: 1.5rem; /* 24px */
--spacing-8: 2rem; /* 32px */
```

## Components

### Buttons

```tsx
<Button variant="default">Primary</Button>
<Button variant="secondary">Secondary</Button>
<Button variant="outline">Outline</Button>
<Button variant="ghost">Ghost</Button>
<Button variant="destructive">Delete</Button>
```

### Cards

```tsx
<Card>
  <CardHeader>
    <CardTitle>Title</CardTitle>
    <CardDescription>Description</CardDescription>
  </CardHeader>
  <CardContent>Content</CardContent>
</Card>
```

### Forms

```tsx
<Form>
  <FormField>
    <FormLabel>Name</FormLabel>
    <FormControl>
      <Input placeholder="Enter name" />
    </FormControl>
    <FormMessage />
  </FormField>
</Form>
```

## Icons

Using Lucide React icons:

```tsx
import { Home, User, Settings } from "lucide-react";
```

## Breakpoints

```css
sm: 640px   /* Mobile landscape */
md: 768px   /* Tablet */
lg: 1024px  /* Desktop */
xl: 1280px  /* Large desktop */
```
