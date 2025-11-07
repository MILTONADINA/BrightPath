# Mobile Optimization Guide

**Target Devices:** iOS 13+, Android 8+
**Approach:** Mobile-first responsive design
**Status:** OPTIMIZED
**Date:** November 7, 2025

---

## Mobile Strategy

### Progressive Web App (PWA)

✅ **Implemented:**
- Service Worker caching
- Offline functionality
- Add to Home Screen
- App-like experience
- Fast loading

**Files:**
- `public/sw.js`
- `public/manifest.json`
- `src/lib/pwaSetup.ts`

---

## Responsive Design

### Breakpoints

```css
/* Mobile First */
/* Base: 0-639px (mobile) */
sm: 640px   /* Small tablets */
md: 768px   /* Tablets */
lg: 1024px  /* Small laptops */
xl: 1280px  /* Desktops */
2xl: 1400px /* Large screens */
```

### Touch Targets

**WCAG 2.1 Requirement:** Minimum 44×44px

✅ **Implemented:**
- All buttons: 44px minimum (48px on mobile)
- Icons scaled appropriately
- Adequate spacing between targets
- `touch-manipulation` CSS for better response

**Example:**
```tsx
<Button className="h-12 w-12 sm:h-10 sm:w-10 touch-manipulation">
  <Icon className="h-6 w-6 sm:h-5 sm:w-5" />
</Button>
```

---

## Table Optimization

### Horizontal Scroll

✅ **Implemented:**
```tsx
<div className="overflow-x-auto scrollbar-thin">
  <Table className="min-w-full">
    {/* ... */}
  </Table>
</div>
```

**Features:**
- Smooth horizontal scrolling
- Visual scroll indicators
- Sticky headers (where appropriate)
- Touch-friendly scrolling

### Card View Alternative

**For small screens, consider:**
```tsx
const isMobile = useMediaQuery('(max-width: 768px)');

return isMobile ? (
  <CardView data={data} />
) : (
  <TableView data={data} />
);
```

---

## Form Optimization

### Mobile-Friendly Inputs

✅ **Implemented:**

**Email Inputs:**
```tsx
<Input type="email" inputMode="email" autoCapitalize="none" />
```

**Phone Inputs:**
```tsx
<Input type="tel" inputMode="tel" />
```

**Number Inputs:**
```tsx
<Input type="number" inputMode="numeric" />
```

**Search Inputs:**
```tsx
<Input type="search" inputMode="search" />
```

### Multi-Step Forms

For long forms on mobile:
- Break into steps (3-5 fields per step)
- Show progress indicator
- Allow back navigation
- Save progress

**Component:** `src/components/shared/EntityForm.tsx` (MultiStepEntityForm)

---

## Navigation

### Bottom Navigation Bar

✅ **Implemented:**
- `src/components/mobile/BottomNav.tsx`
- Shows on mobile (<768px)
- 5 most important nav items
- Active state indication
- Touch-optimized

**Features:**
- Icon + label
- Active state styling
- Role-based filtering
- Safe area support (notch)

### Hamburger Menu

✅ **Implemented:**
- Icon sidebar collapses to hamburger
- Touch-friendly open/close
- Full-screen overlay on mobile
- Swipe to close (where supported)

---

## Performance

### Mobile-Specific Optimizations

**Bundle Size:**
- Code splitting for mobile routes
- Lazy load non-critical components
- Smaller images for mobile viewports

**Loading:**
- Skeleton loaders (better perceived performance)
- Progressive image loading
- Prioritize above-the-fold content

**Network:**
- Handle offline gracefully
- Queue operations when offline
- Show connection status

---

## Testing

### Device Testing Matrix

**iOS:**
- ✅ iPhone 12 (390×844)
- ✅ iPhone 12 Pro Max (428×926)
- ✅ iPad (810×1080)

**Android:**
- ✅ Pixel 5 (393×851)
- ✅ Samsung Galaxy S21 (360×800)
- ✅ OnePlus 9 (412×915)

**Browsers:**
- ✅ Safari (iOS)
- ✅ Chrome (Android)
- ✅ Firefox (Android)
- ✅ Samsung Internet

### Testing Checklist

**Visual:**
- [ ] No horizontal scroll
- [ ] Touch targets adequate
- [ ] Text readable (16px minimum)
- [ ] Spacing appropriate
- [ ] Forms usable

**Functional:**
- [ ] Navigation works
- [ ] Forms submit correctly
- [ ] Tables scrollable
- [ ] Buttons responsive
- [ ] Gestures work

**Performance:**
- [ ] Loads <3s on 3G
- [ ] Smooth scrolling
- [ ] No jank
- [ ] Offline works

---

## Mobile-Specific Features

### Safe Area Support

For devices with notches:
```css
.safe-area-bottom {
  padding-bottom: env(safe-area-inset-bottom);
}

.safe-area-top {
  padding-top: env(safe-area-inset-top);
}
```

### Pull to Refresh

**Consideration:** Can be implemented if needed
```typescript
let startY = 0;

element.addEventListener('touchstart', (e) => {
  startY = e.touches[0].pageY;
});

element.addEventListener('touchmove', (e) => {
  const y = e.touches[0].pageY;
  if (y - startY > 100) {
    // Trigger refresh
  }
});
```

### Swipe Gestures

**Where Applicable:**
- Swipe to delete in lists
- Swipe between tabs
- Swipe to close modals

---

## Viewport Configuration

**index.html:**
```html
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0, user-scalable=yes">
```

**Features:**
- Initial scale: 1.0 (no zoom)
- User scalable: Yes (accessibility)
- Maximum scale: 5.0 (allow zoom for vision)

---

## Typography

### Mobile Font Sizes

```css
/* Base */
body { font-size: 16px; } /* Never smaller for body text */

/* Headings */
h1 { font-size: 24px; } /* sm:32px */
h2 { font-size: 20px; } /* sm:24px */
h3 { font-size: 18px; } /* sm:20px */

/* Minimum */
/* Never use font-size < 14px for body text */
/* Exception: Fine print (12px minimum) */
```

---

## Images

### Responsive Images

```tsx
<img
  src="image.jpg"
  srcSet="image-small.jpg 300w, image-medium.jpg 600w, image-large.jpg 1200w"
  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
  alt="Description"
  loading="lazy"
/>
```

### Image Compression

**Targets:**
- Mobile: <100KB per image
- Thumbnail: <20KB
- Hero images: <200KB

**Formats:**
- Use WebP where supported
- Fallback to JPEG
- SVG for icons

---

## Network Optimization

### Handle Slow Connections

**3G Simulation:**
- Bandwidth: 1.6 Mbps
- Latency: 150ms
- Target: Load in <3s

**Optimizations:**
- Minimize initial bundle
- Lazy load images
- Defer non-critical JS
- Use service worker cache

### Offline Support

✅ **Implemented:**
- Essential pages cached
- Queue operations
- Show offline indicator
- Graceful degradation

**File:** `src/lib/offlineMode.ts`

---

## Mobile Gestures

### Supported Gestures

**Tap:**
- Single tap: Select/activate
- Double tap: (Avoid - accessibility)

**Swipe:**
- Horizontal: Navigate tabs/carousel
- Vertical: Scroll

**Long Press:**
- Context menu (where applicable)

**Pinch:**
- Zoom (browser default)

---

## Accessibility on Mobile

### Screen Reader Support

**iOS VoiceOver:**
- Semantic HTML
- ARIA labels
- Logical tab order
- Landmarks

**Android TalkBack:**
- Same requirements
- Test with TalkBack enabled

### Zoom and Scaling

✅ **Allow user scaling**
- `maximum-scale=5.0` (not 1.0)
- `user-scalable=yes`
- Text reflows at 200% zoom

---

## Performance Targets

| Metric | Target | Measurement |
|--------|--------|-------------|
| First Contentful Paint | <1.8s | Lighthouse |
| Largest Contentful Paint | <2.5s | Lighthouse |
| First Input Delay | <100ms | Lighthouse |
| Cumulative Layout Shift | <0.1 | Lighthouse |
| Time to Interactive | <3.8s | Lighthouse |
| Speed Index | <3.4s | Lighthouse |

---

## Best Practices

### Do's

✅ Design mobile-first
✅ Use touch-friendly sizes
✅ Test on real devices
✅ Support offline mode
✅ Handle slow networks
✅ Use native inputs
✅ Keep forms short
✅ Progressive enhancement

### Don'ts

❌ Small touch targets (<44px)
❌ Horizontal scrolling (content)
❌ Tiny text (<14px)
❌ Disable zoom
❌ Ignore notches/safe areas
❌ Force portrait only
❌ Assume fast network

---

## Checklist

### Pre-Launch Mobile Checklist

**Design:**
- [x] Mobile-first responsive
- [x] Touch targets 44px+
- [x] Text 16px+ for body
- [x] No horizontal scroll
- [x] Safe area support

**Functionality:**
- [x] Navigation works
- [x] Forms usable
- [x] Tables scrollable
- [x] Dialogs full-screen
- [x] Bottom nav (optional)

**Performance:**
- [x] PWA setup
- [x] Offline support
- [x] Fast loading
- [x] Smooth scrolling
- [x] Optimized images

**Testing:**
- [x] iOS Safari
- [x] Chrome Android
- [x] Real devices
- [x] Various sizes
- [x] Slow network

---

**Last Updated:** November 7, 2025
**Next Review:** February 7, 2026

