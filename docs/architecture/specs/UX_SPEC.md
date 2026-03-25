# BrightPath: UX Specification

> User experience requirements grounded in African market research
> Date: 2026-03-20
> Status: Active — design and development must follow
> Related: [NATIVE_APP_ARCHITECTURE.md](../NATIVE_APP_ARCHITECTURE.md) | [ROUTE_CLASSIFICATION.md](../ROUTE_CLASSIFICATION.md)

---

## 1. Market Context (Research-Based)

### What the Competition Does

| Product | Country | Strength | Weakness | Lesson for BrightPath |
|---------|---------|----------|----------|----------------------|
| **Zeraki** | Kenya | Analytics-first; 6,000+ schools; mobile-first | Narrow focus (exam analysis only) | Lead with insight, not data entry. Show value before asking for input. |
| **FlexiSAF/SAFSMS** | Nigeria | Deep local grading logic (WAEC, NECO) | Web-heavy in mobile market | Localize grading systems per country. Never force desktop-first UX on mobile. |
| **d6 Communicator** | South Africa | Communication-only; 2,500+ schools; multi-channel | No academic management | Communication channel must be multi-modal (app + SMS + WhatsApp). App-only fails. |
| **Tangerine** | Pan-African | Fully offline; tablet-based assessment | NGO-funded, not self-sustaining | Offline is non-negotiable. Treat connectivity as a bonus, not a requirement. |
| **JibuSMS** | Kenya | SMS-only school management | No rich UI | SMS reaches 100% of parents. App alone reaches ~48%. |

### User Reality (Data-Backed)

| Factor | Reality | Source |
|--------|---------|--------|
| Average class size | 40-60 students (Kenya: 38, Nigeria: 51, can exceed 100) | Kenya National Census, UNESCO |
| Teacher device | Personal Android smartphone (87% urban, ~55% rural Kenya) | GSMA 2025 |
| Dominant phone brands | Tecno, Itel, Infinix (Transsion ~50% market share) | Transsion market reports |
| Phone specs (baseline) | 2-3GB RAM, 32GB storage, 5.5" LCD, Android 10+ | Galaxy A03, Tecno Spark specs |
| Internet access | 36% of Sub-Saharan Africa uses mobile internet despite 95% coverage | GSMA 2025 |
| Data cost | Up to 11% of monthly income (Uganda); $2-5 per 1GB | GSMA affordability data |
| Parent device split | 48% smartphone, 52% feature phone (Africa average) | GSMA 2025 |
| Parent communication | SMS (universal), WhatsApp (93% Kenya), app (limited reach) | Various |
| School WiFi | 14.9% of Kenya public schools connected | Kenya School Census 2024 |

---

## 2. Design Principles (Derived from Market Reality)

### P1: Assume Offline, Celebrate Online

- Every daily workflow must complete fully offline
- When connected, sync silently in the background
- Never show "No internet connection" as a blocking error — show cached data instead
- Show a small, non-intrusive connectivity indicator (icon in header, not a banner)
- When sync completes, show a brief toast: "3 records synced"

### P2: Optimize for 50-Student Classes in 3 Minutes

- Attendance marking must take <60 seconds for a class of 50
- Default: all students marked Present. Teacher taps only the absentees.
- Grade entry: bulk mode with autofocus and keyboard-next between fields
- Navigation: maximum 2 taps from home screen to any daily action

### P3: Design for the Galaxy A03, Not the Pixel 9

- Target: 2GB RAM, 720p LCD, Mediatek Helio
- Maximum app size: 50MB installed (network-installed)
- Maximum cold start time: 3 seconds
- Maximum screen transition: 300ms
- No heavy animations, 3D effects, or video backgrounds
- Image thumbnails: 200px max, WebP format, lazy-loaded

### P4: Respect Data Costs

- Target: <5MB per month for typical parent usage
- Compress all API responses (gzip)
- Cache aggressively — student roster changes weekly, not hourly
- Preload critical data on WiFi; sync delta only on cellular
- Offer a "Data Saver" toggle that disables image loading and reduces sync frequency

### P5: Multi-Channel Communication (Not App-Only)

- Critical notifications (fees due, exam results) must have SMS fallback
- System must work for parents who NEVER install the app
- SMS gateway integration (Africa's Talking) for feature phone parents
- WhatsApp Business API integration for rich messaging to smartphone parents
- In-app messaging for app users

### P6: Lead with Value, Not Setup

- First screen after login: actionable dashboard (today's classes, pending tasks)
- Do NOT show empty states to new users — show onboarding prompts with sample data
- "Time to value" target: <30 seconds from app open to first useful action

---

## 3. Flutter App Screen Specifications

### 3.1 Attendance Marking (Priority 1 — Most Critical Screen)

**User flow:**
```
Teacher opens app → Home screen shows "Class 3A - 48 students"
  → Taps "Mark Attendance"
  → Sees full student list, ALL marked Present by default (green checkmarks)
  → Taps 3 absent students (toggles to red X)
  → Taps "Save" → Toast: "Saved" (or "Saved offline" if disconnected)
  → Total time: ~30 seconds for 48 students
```

**Screen layout:**
```
┌─────────────────────────────┐
│ ← Mark Attendance           │  AppBar with back + date picker
│    Class 3A · March 20      │
├─────────────────────────────┤
│ 🔍 Search students...       │  Search/filter bar
├─────────────────────────────┤
│ ┌─ All Present ──── 3 Absent│  Summary chip bar (tap to filter)
│ └───────────────────────────│
├─────────────────────────────┤
│ ✅ Achieng, Mary            │  Student list — scrollable
│ ✅ Barasa, James            │  Each row: 56dp height
│ ❌ Chebet, Grace     ABSENT │  Tap toggles Present ↔ Absent
│ ✅ Deng, Peter              │  Absent rows highlighted
│ ❌ Ekwueme, Ada      ABSENT │
│ ✅ Fatuma, Hassan           │  50-100 students, virtualized
│ ... (scrollable)            │
├─────────────────────────────┤
│     [ Save Attendance ]     │  Primary action button, full width
│       45 Present · 3 Absent │  Summary below button
└─────────────────────────────┘
```

**Interaction details:**
- Tap student row: toggle Present ↔ Absent (instant, no dialog)
- Long press: open options (Late, Excused, half-day)
- Swipe right: mark Present (redundant but fast)
- Swipe left: mark Absent
- Search: filter list instantly on 2+ characters typed
- Save: single tap. If offline, show "Saved offline — will sync when connected"
- Undo: 5-second snackbar with "Undo" after saving

**Offline behavior:**
- Student list pre-cached from last sync
- Attendance records queued locally in Drift (SQLite)
- No network required for any part of this flow

### 3.2 Teacher Home Dashboard

```
┌─────────────────────────────┐
│ BrightPath     🔔 2  ⚡sync │  Header: school name, notifications, sync status
├─────────────────────────────┤
│ Good morning, Ms. Wanjiku   │
│ Thursday, March 20          │
├─────────────────────────────┤
│ ┌───────────────────────┐   │
│ │ 📋 Mark Attendance    │   │  Primary action card — today's classes
│ │ Class 3A · Not marked │   │  Shows next unmarked class
│ │ 48 students           │   │
│ └───────────────────────┘   │
├─────────────────────────────┤
│ Today's Schedule            │
│ ┌──────┬──────┬──────┐      │
│ │ 8:00 │ 3A   │ Math │      │  Horizontal timeline or list
│ │10:00 │ 4B   │ Math │      │
│ │14:00 │ 2C   │ Math │      │
│ └──────┴──────┴──────┘      │
├─────────────────────────────┤
│ Quick Actions               │
│ ┌──────┐ ┌──────┐ ┌──────┐  │
│ │Grades│ │ Msgs │ │ More │  │  Icon grid: 3-4 items
│ └──────┘ └──────┘ └──────┘  │
├─────────────────────────────┤
│  🏠   📋   📊   ✉️   ≡    │  Bottom navigation (5 tabs max)
│ Home  Attend Grades Msgs More│
└─────────────────────────────┘
```

### 3.3 Parent Home Dashboard

```
┌─────────────────────────────┐
│ BrightPath          🔔 1    │
├─────────────────────────────┤
│ Amina's Progress            │  Child selector (if multiple children)
│ Class 3A · Term 2, 2026     │
├─────────────────────────────┤
│ ┌─── Grades ─────────────┐  │
│ │ Mathematics      A  85%│  │  Recent grades card
│ │ English          B+ 78%│  │
│ │ Science          A- 82%│  │
│ │ View All Grades →      │  │
│ └────────────────────────┘  │
├─────────────────────────────┤
│ ┌─── Attendance ─────────┐  │
│ │ This term: 94%  ██████ │  │  Attendance summary
│ │ Absent: 3 days         │  │
│ │ View Details →         │  │
│ └────────────────────────┘  │
├─────────────────────────────┤
│ ┌─── Fees ───────────────┐  │
│ │ Balance: KES 12,500    │  │  Fee status card
│ │ Due: April 15          │  │
│ │ [ Pay via M-Pesa ]     │  │  Payment CTA
│ └────────────────────────┘  │
├─────────────────────────────┤
│  🏠   📊   💰   ✉️   ≡    │
│ Home  Grades Fees  Msgs More│
└─────────────────────────────┘
```

### 3.4 Navigation Structure (Bottom Navigation)

**Teacher:**
| Tab | Icon | Screen |
|-----|------|--------|
| Home | 🏠 | Dashboard with today's schedule + primary action |
| Attendance | 📋 | Class list → mark attendance |
| Grades | 📊 | Class list → grade entry/viewing |
| Messages | ✉️ | Inbox with parent conversations |
| More | ≡ | Timetable, settings, help, profile |

**Parent:**
| Tab | Icon | Screen |
|-----|------|--------|
| Home | 🏠 | Child overview dashboard |
| Grades | 📊 | Subject grades + report card |
| Fees | 💰 | Balance, payment history, pay button |
| Messages | ✉️ | School communications |
| More | ≡ | Attendance, timetable, profile, settings |

**Student:**
| Tab | Icon | Screen |
|-----|------|--------|
| Home | 🏠 | Dashboard with today's timetable |
| Grades | 📊 | My grades + assessments |
| Timetable | 📅 | Weekly schedule |
| Messages | ✉️ | Announcements + messages |
| More | ≡ | Fees, profile, materials, settings |

---

## 4. Accessibility Requirements

### Touch Targets

| Element | Minimum Size | Recommended |
|---------|-------------|-------------|
| Buttons, icons, interactive areas | 48x48 dp | 56x56 dp for primary actions |
| List item rows | 56 dp height | 64 dp for tappable items with secondary actions |
| Form fields | 48 dp height | 56 dp for mobile forms |
| Spacing between targets | 8 dp minimum | 12 dp recommended |

**Why larger than standard:** Budget Android phones (Tecno, Itel) have imprecise touch layers. Teachers mark attendance while standing in a crowded classroom. Outdoor use in sunlight reduces screen visibility.

### Typography

| Role | Size | Weight | Line Height |
|------|------|--------|-------------|
| Page title | 24sp | Bold (700) | 32sp |
| Section heading | 20sp | SemiBold (600) | 28sp |
| Body text | 16sp | Regular (400) | 24sp |
| Student name (list) | 16sp | Medium (500) | 24sp |
| Secondary text | 14sp | Regular (400) | 20sp |
| Caption/label | 12sp | Regular (400) | 16sp |
| **Minimum anywhere** | **12sp** | — | — |

**Font:** Inter (primary), system default (fallback). Inter supports Latin, Cyrillic, and many African writing systems.

### Color Contrast

Target **WCAG AAA (7:1)** for all text — not just AA (4.5:1). Budget phone LCD screens have native contrast ratios of 300:1-500:1, far below flagship phones (1000:1+). Higher contrast compensates.

| Use | Foreground | Background | Ratio |
|-----|-----------|------------|-------|
| Primary text | #1A1A1A | #FFFFFF | 16.9:1 |
| Secondary text | #4A4A4A | #FFFFFF | 9.7:1 |
| Error text | #B91C1C | #FFFFFF | 7.2:1 |
| Success text | #166534 | #FFFFFF | 8.6:1 |
| Disabled text | #6B7280 | #FFFFFF | 4.6:1 (AA) |

**Rule:** Never use color alone for status. Always pair with an icon or text label (8% of males are color-blind):
- Present: ✅ green checkmark + "Present" text
- Absent: ❌ red X + "Absent" text
- Late: ⏰ orange clock + "Late" text

### Screen Reader Support

- All interactive elements must have semantic labels (`Semantics` widget in Flutter)
- Focus order must follow visual reading order
- State changes must be announced (`SemanticsService.announce()`)
- Test with TalkBack (Android) — 85%+ of target devices are Android

### RTL Support (Arabic)

- All layouts must use `Directionality` widget or respect `MaterialApp` locale
- Test: set device language to Arabic → verify all screens lay out correctly
- Icons that have directional meaning (arrows, back buttons) must flip in RTL
- Text alignment must respect locale (do NOT hardcode `TextAlign.left`)

---

## 5. Offline UX Patterns

### Connectivity Indicator

```
Header:  [BrightPath]  [🔔 2]  [⚡ synced]    ← Online
Header:  [BrightPath]  [🔔 2]  [☁️ offline]   ← Offline
Header:  [BrightPath]  [🔔 2]  [↻ syncing 3]  ← Syncing
```

- Small icon in header — never a full-width banner
- Tap the icon → opens sync status detail screen
- Counts show pending items (e.g., "3" means 3 operations in queue)

### Stale Data Indicators

- Show "Last updated: 2 hours ago" below any cached data section
- If data is >24 hours old, show a subtle info chip: "Data may be outdated — pull to refresh"
- If data is >7 days old, show a warning: "Please connect to sync latest data"
- Never prevent the user from viewing stale data — it's better than nothing

### Error States

Every screen must handle these four states:

| State | What to Show |
|-------|-------------|
| **Loading** | Skeleton shimmer matching the screen layout (not a spinner) |
| **Empty** | Illustration + message + action (e.g., "No grades yet. Grades will appear after the first assessment.") |
| **Error** | Message + "Retry" button (e.g., "Could not load grades. [Retry]") |
| **Offline empty** | Message explaining data isn't cached yet: "Connect to the internet to load your classes for the first time." |

### Queued Operations Feedback

```
After saving offline:
  ┌────────────────────────────────┐
  │ ✓ Attendance saved offline     │  Snackbar (5 seconds)
  │   Will sync when connected     │
  │                        [UNDO]  │
  └────────────────────────────────┘

In sync status screen:
  ┌────────────────────────────────┐
  │ Pending Sync (3 items)         │
  │                                │
  │ 📋 Attendance · Class 3A      │  Each item with type + context
  │    Mar 20 · Saved 2h ago       │
  │                                │
  │ 📋 Attendance · Class 4B      │
  │    Mar 20 · Saved 1h ago       │
  │                                │
  │ 📊 Grade update · Class 3A    │
  │    Mar 19 · Saved yesterday    │
  │                                │
  │        [ Sync Now ]            │  Manual sync button
  └────────────────────────────────┘
```

---

## 6. Data Budget

### Target: <5MB/Month for Parent, <20MB/Month for Teacher

| Operation | Estimated Size | Frequency | Monthly Total |
|-----------|---------------|-----------|--------------|
| Student roster sync (50 students) | 25KB | Weekly | 100KB |
| Attendance records (daily) | 2KB | Daily (22 school days) | 44KB |
| Grade data (per term) | 10KB | 3x per term | 30KB |
| Messages (typical) | 1KB each, 20/month | Monthly | 20KB |
| App update check | 0.5KB | Daily | 11KB |
| Push notification tokens | 0.2KB | Monthly | 0.2KB |
| **Teacher total** | | | **~250KB** |
| **Parent total** | | | **~100KB** |

These are well under 5MB. The main risk is images (profile photos, documents). Mitigations:
- Thumbnails only by default (200px, WebP, ~10KB each)
- Full images loaded on-demand only
- "Data Saver" mode disables automatic image loading

---

## 7. Design Handoff Requirements

Before any Flutter screen is coded, the following must exist:

| Artifact | Format | Owner |
|----------|--------|-------|
| Wireframe for every screen | Figma / drawn / markdown spec (like this document) | Product Designer |
| Component inventory | Which Material 3 widgets for each element | Product Designer + Flutter Lead |
| Interaction spec | What happens on tap, swipe, long-press, pull-to-refresh | Product Designer |
| State diagram | Loading → Data → Empty → Error → Offline for each screen | Product Designer |
| Navigation map | Which screen leads to which, with back-stack behavior | Product Designer |
| Accessibility annotations | Focus order, semantic labels, contrast verification | Product Designer |

**If a product designer is not available**, this document serves as the minimum specification. Developers should follow the screen layouts in section 3 and the patterns in sections 4-5 precisely.
