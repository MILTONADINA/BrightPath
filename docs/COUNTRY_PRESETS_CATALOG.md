# Country Presets Catalog — SchoolHub

## Overview

This catalog defines country-specific configurations applied at school creation. It includes currency, education structure, grading systems, date/time formats, phone masking, and messaging constraints.

**Implementation**: Stored in `country_presets` table; selected during Principal onboarding.

---

## Preset Structure

```typescript
interface CountryPreset {
  id: string; // ISO 3166-1 alpha-2 code
  name: string;
  currency: {
    code: string; // ISO 4217
    symbol: string;
    decimals: number;
    format: string; // e.g., "1,234.56"
  };
  education: {
    levels: EducationLevel[];
    examBoards: ExamBoard[];
    defaultCalendar: AcademicCalendar;
  };
  formats: {
    phone: string; // E.164 format template
    date: string; // moment.js format
    time: string; // 12h or 24h
  };
  messaging: {
    smsConstraints: string; // URL to docs
    whatsappGuidelines: string; // URL to docs
    providers: string[]; // Available providers
  };
}

interface EducationLevel {
  key: string;
  label: string;
  gradesystem: GradeScale[];
}

interface ExamBoard {
  name: string;
  acronym: string;
  website: string;
}

interface GradeScale {
  grade: string;
  minScore: number;
  maxScore: number;
  points: number;
  description?: string;
}

interface AcademicCalendar {
  yearStart: string; // MM-DD
  yearEnd: string; // MM-DD
  terms: Term[];
}

interface Term {
  name: string;
  start: string; // MM-DD
  end: string; // MM-DD
}
```

---

## Country Presets

### Kenya (KE)

```json
{
  "id": "KE",
  "name": "Kenya",
  "currency": {
    "code": "KES",
    "symbol": "KSh",
    "decimals": 2,
    "format": "1,234.56"
  },
  "education": {
    "levels": [
      {
        "key": "primary",
        "label": "Primary School",
        "gradeSystem": [
          { "grade": "A", "minScore": 80, "maxScore": 100, "points": 12 },
          { "grade": "A-", "minScore": 75, "maxScore": 79, "points": 11 },
          { "grade": "B+", "minScore": 70, "maxScore": 74, "points": 10 },
          { "grade": "B", "minScore": 65, "maxScore": 69, "points": 9 },
          { "grade": "B-", "minScore": 60, "maxScore": 64, "points": 8 },
          { "grade": "C+", "minScore": 55, "maxScore": 59, "points": 7 },
          { "grade": "C", "minScore": 50, "maxScore": 54, "points": 6 },
          { "grade": "C-", "minScore": 45, "maxScore": 49, "points": 5 },
          { "grade": "D+", "minScore": 40, "maxScore": 44, "points": 4 },
          { "grade": "D", "minScore": 35, "maxScore": 39, "points": 3 },
          { "grade": "D-", "minScore": 30, "maxScore": 34, "points": 2 },
          { "grade": "E", "minScore": 0, "maxScore": 29, "points": 1 }
        ]
      },
      {
        "key": "secondary",
        "label": "Secondary School (Form 1-4)",
        "gradeSystem": [
          { "grade": "A", "minScore": 80, "maxScore": 100, "points": 12 },
          { "grade": "A-", "minScore": 75, "maxScore": 79, "points": 11 },
          { "grade": "B+", "minScore": 70, "maxScore": 74, "points": 10 },
          { "grade": "B", "minScore": 65, "maxScore": 69, "points": 9 },
          { "grade": "B-", "minScore": 60, "maxScore": 64, "points": 8 },
          { "grade": "C+", "minScore": 55, "maxScore": 59, "points": 7 },
          { "grade": "C", "minScore": 50, "maxScore": 54, "points": 6 },
          { "grade": "C-", "minScore": 45, "maxScore": 49, "points": 5 },
          { "grade": "D+", "minScore": 40, "maxScore": 44, "points": 4 },
          { "grade": "D", "minScore": 35, "maxScore": 39, "points": 3 },
          { "grade": "D-", "minScore": 30, "maxScore": 34, "points": 2 },
          { "grade": "E", "minScore": 0, "maxScore": 29, "points": 1 }
        ]
      }
    ],
    "examBoards": [
      {
        "name": "Kenya National Examinations Council",
        "acronym": "KNEC",
        "website": "https://www.knec.ac.ke"
      }
    ],
    "defaultCalendar": {
      "yearStart": "01-04",
      "yearEnd": "11-30",
      "terms": [
        { "name": "Term 1", "start": "01-04", "end": "03-31" },
        { "name": "Term 2", "start": "05-01", "end": "08-15" },
        { "name": "Term 3", "start": "09-01", "end": "11-30" }
      ]
    }
  },
  "formats": {
    "phone": "+254XXXXXXXXX",
    "date": "DD/MM/YYYY",
    "time": "12h"
  },
  "messaging": {
    "smsConstraints": "https://docs.schoolhub.africa/messaging/kenya-sms",
    "whatsappGuidelines": "https://docs.schoolhub.africa/messaging/kenya-whatsapp",
    "providers": ["Safaricom", "Airtel Kenya", "Telkom Kenya"]
  }
}
```

**Notes**:
- KCSE grading: 12-point scale (A to E)
- Three-term academic year
- M-Pesa dominant payment method
- SMS sender ID registration required

---

### Nigeria (NG)

```json
{
  "id": "NG",
  "name": "Nigeria",
  "currency": {
    "code": "NGN",
    "symbol": "₦",
    "decimals": 2,
    "format": "1,234.56"
  },
  "education": {
    "levels": [
      {
        "key": "primary",
        "label": "Primary School",
        "gradeSystem": [
          { "grade": "A", "minScore": 75, "maxScore": 100, "points": 5, "description": "Excellent" },
          { "grade": "B", "minScore": 60, "maxScore": 74, "points": 4, "description": "Very Good" },
          { "grade": "C", "minScore": 50, "maxScore": 59, "points": 3, "description": "Good" },
          { "grade": "D", "minScore": 45, "maxScore": 49, "points": 2, "description": "Pass" },
          { "grade": "E", "minScore": 40, "maxScore": 44, "points": 1, "description": "Poor Pass" },
          { "grade": "F", "minScore": 0, "maxScore": 39, "points": 0, "description": "Fail" }
        ]
      },
      {
        "key": "junior_secondary",
        "label": "Junior Secondary (JSS 1-3)",
        "gradeSystem": [
          { "grade": "A", "minScore": 75, "maxScore": 100, "points": 5 },
          { "grade": "B", "minScore": 60, "maxScore": 74, "points": 4 },
          { "grade": "C", "minScore": 50, "maxScore": 59, "points": 3 },
          { "grade": "D", "minScore": 45, "maxScore": 49, "points": 2 },
          { "grade": "E", "minScore": 40, "maxScore": 44, "points": 1 },
          { "grade": "F", "minScore": 0, "maxScore": 39, "points": 0 }
        ]
      },
      {
        "key": "senior_secondary",
        "label": "Senior Secondary (SS 1-3)",
        "gradeSystem": [
          { "grade": "A1", "minScore": 75, "maxScore": 100, "points": 9, "description": "Excellent" },
          { "grade": "B2", "minScore": 70, "maxScore": 74, "points": 8, "description": "Very Good" },
          { "grade": "B3", "minScore": 65, "maxScore": 69, "points": 7, "description": "Good" },
          { "grade": "C4", "minScore": 60, "maxScore": 64, "points": 6, "description": "Credit" },
          { "grade": "C5", "minScore": 55, "maxScore": 59, "points": 5, "description": "Credit" },
          { "grade": "C6", "minScore": 50, "maxScore": 54, "points": 4, "description": "Credit" },
          { "grade": "D7", "minScore": 45, "maxScore": 49, "points": 3, "description": "Pass" },
          { "grade": "E8", "minScore": 40, "maxScore": 44, "points": 2, "description": "Pass" },
          { "grade": "F9", "minScore": 0, "maxScore": 39, "points": 1, "description": "Fail" }
        ]
      }
    ],
    "examBoards": [
      {
        "name": "West African Examinations Council",
        "acronym": "WAEC",
        "website": "https://www.waecnigeria.org"
      },
      {
        "name": "National Examinations Council",
        "acronym": "NECO",
        "website": "https://www.neco.gov.ng"
      }
    ],
    "defaultCalendar": {
      "yearStart": "09-01",
      "yearEnd": "07-31",
      "terms": [
        { "name": "First Term", "start": "09-01", "end": "12-15" },
        { "name": "Second Term", "start": "01-05", "end": "04-05" },
        { "name": "Third Term", "start": "04-20", "end": "07-31" }
      ]
    }
  },
  "formats": {
    "phone": "+234XXXXXXXXXX",
    "date": "DD/MM/YYYY",
    "time": "12h"
  },
  "messaging": {
    "smsConstraints": "https://docs.schoolhub.africa/messaging/nigeria-sms",
    "whatsappGuidelines": "https://docs.schoolhub.africa/messaging/nigeria-whatsapp",
    "providers": ["MTN Nigeria", "Glo", "Airtel Nigeria", "9mobile"]
  }
}
```

**Notes**:
- WASSCE/NECO grading: 9-point scale (A1-F9)
- Three-term system (Sep-Jul)
- Multiple mobile money providers
- Sender ID rules vary by operator

---

### Ghana (GH)

```json
{
  "id": "GH",
  "name": "Ghana",
  "currency": {
    "code": "GHS",
    "symbol": "GH₵",
    "decimals": 2,
    "format": "1,234.56"
  },
  "education": {
    "levels": [
      {
        "key": "primary",
        "label": "Primary School",
        "gradeSystem": [
          { "grade": "1", "minScore": 80, "maxScore": 100, "points": 5, "description": "Highest" },
          { "grade": "2", "minScore": 70, "maxScore": 79, "points": 4, "description": "Higher" },
          { "grade": "3", "minScore": 60, "maxScore": 69, "points": 3, "description": "High" },
          { "grade": "4", "minScore": 55, "maxScore": 59, "points": 2, "description": "High Average" },
          { "grade": "5", "minScore": 50, "maxScore": 54, "points": 1, "description": "Average" },
          { "grade": "6", "minScore": 45, "maxScore": 49, "points": 0, "description": "Low Average" },
          { "grade": "7", "minScore": 40, "maxScore": 44, "points": 0, "description": "Low" },
          { "grade": "8", "minScore": 35, "maxScore": 39, "points": 0, "description": "Lower" },
          { "grade": "9", "minScore": 0, "maxScore": 34, "points": 0, "description": "Lowest" }
        ]
      },
      {
        "key": "jhs",
        "label": "Junior High School (JHS 1-3)",
        "gradeSystem": [
          { "grade": "A1", "minScore": 80, "maxScore": 100, "points": 9 },
          { "grade": "B2", "minScore": 70, "maxScore": 79, "points": 8 },
          { "grade": "B3", "minScore": 65, "maxScore": 69, "points": 7 },
          { "grade": "C4", "minScore": 60, "maxScore": 64, "points": 6 },
          { "grade": "C5", "minScore": 55, "maxScore": 59, "points": 5 },
          { "grade": "C6", "minScore": 50, "maxScore": 54, "points": 4 },
          { "grade": "D7", "minScore": 45, "maxScore": 49, "points": 3 },
          { "grade": "E8", "minScore": 40, "maxScore": 44, "points": 2 },
          { "grade": "F9", "minScore": 0, "maxScore": 39, "points": 1 }
        ]
      },
      {
        "key": "shs",
        "label": "Senior High School (SHS 1-3)",
        "gradeSystem": [
          { "grade": "A1", "minScore": 80, "maxScore": 100, "points": 9 },
          { "grade": "B2", "minScore": 70, "maxScore": 79, "points": 8 },
          { "grade": "B3", "minScore": 65, "maxScore": 69, "points": 7 },
          { "grade": "C4", "minScore": 60, "maxScore": 64, "points": 6 },
          { "grade": "C5", "minScore": 55, "maxScore": 59, "points": 5 },
          { "grade": "C6", "minScore": 50, "maxScore": 54, "points": 4 },
          { "grade": "D7", "minScore": 45, "maxScore": 49, "points": 3 },
          { "grade": "E8", "minScore": 40, "maxScore": 44, "points": 2 },
          { "grade": "F9", "minScore": 0, "maxScore": 39, "points": 1 }
        ]
      }
    ],
    "examBoards": [
      {
        "name": "West African Examinations Council",
        "acronym": "WAEC",
        "website": "https://www.waecgh.org"
      }
    ],
    "defaultCalendar": {
      "yearStart": "09-01",
      "yearEnd": "07-31",
      "terms": [
        { "name": "First Term", "start": "09-01", "end": "12-20" },
        { "name": "Second Term", "start": "01-10", "end": "04-10" },
        { "name": "Third Term", "start": "04-25", "end": "07-31" }
      ]
    }
  },
  "formats": {
    "phone": "+233XXXXXXXXX",
    "date": "DD/MM/YYYY",
    "time": "12h"
  },
  "messaging": {
    "smsConstraints": "https://docs.schoolhub.africa/messaging/ghana-sms",
    "whatsappGuidelines": "https://docs.schoolhub.africa/messaging/ghana-whatsapp",
    "providers": ["MTN Ghana", "Vodafone Ghana", "AirtelTigo"]
  }
}
```

**Notes**:
- WAEC BECE/WASSCE grading
- Primary uses 1-9 scale; JHS/SHS use A1-F9
- Mobile money (MTN MoMo, Vodafone Cash)

---

### Uganda (UG)

```json
{
  "id": "UG",
  "name": "Uganda",
  "currency": {
    "code": "UGX",
    "symbol": "UGX",
    "decimals": 0,
    "format": "1,234"
  },
  "education": {
    "levels": [
      {
        "key": "primary",
        "label": "Primary School (P.1-P.7)",
        "gradeSystem": [
          { "grade": "1", "minScore": 80, "maxScore": 100, "points": 4 },
          { "grade": "2", "minScore": 65, "maxScore": 79, "points": 3 },
          { "grade": "3", "minScore": 55, "maxScore": 64, "points": 2 },
          { "grade": "4", "minScore": 45, "maxScore": 54, "points": 1 },
          { "grade": "9", "minScore": 0, "maxScore": 44, "points": 0, "description": "Fail" }
        ]
      },
      {
        "key": "o_level",
        "label": "Ordinary Level (S.1-S.4)",
        "gradeSystem": [
          { "grade": "D1", "minScore": 80, "maxScore": 100, "points": 1, "description": "Distinction 1" },
          { "grade": "D2", "minScore": 75, "maxScore": 79, "points": 2, "description": "Distinction 2" },
          { "grade": "C3", "minScore": 70, "maxScore": 74, "points": 3, "description": "Credit 3" },
          { "grade": "C4", "minScore": 65, "maxScore": 69, "points": 4, "description": "Credit 4" },
          { "grade": "C5", "minScore": 60, "maxScore": 64, "points": 5, "description": "Credit 5" },
          { "grade": "C6", "minScore": 55, "maxScore": 59, "points": 6, "description": "Credit 6" },
          { "grade": "P7", "minScore": 50, "maxScore": 54, "points": 7, "description": "Pass 7" },
          { "grade": "P8", "minScore": 45, "maxScore": 49, "points": 8, "description": "Pass 8" },
          { "grade": "F9", "minScore": 0, "maxScore": 44, "points": 9, "description": "Fail" }
        ]
      },
      {
        "key": "a_level",
        "label": "Advanced Level (S.5-S.6)",
        "gradeSystem": [
          { "grade": "A", "minScore": 75, "maxScore": 100, "points": 6 },
          { "grade": "B", "minScore": 65, "maxScore": 74, "points": 5 },
          { "grade": "C", "minScore": 55, "maxScore": 64, "points": 4 },
          { "grade": "D", "minScore": 50, "maxScore": 54, "points": 3 },
          { "grade": "E", "minScore": 45, "maxScore": 49, "points": 2 },
          { "grade": "O", "minScore": 40, "maxScore": 44, "points": 1 },
          { "grade": "F", "minScore": 0, "maxScore": 39, "points": 0 }
        ]
      }
    ],
    "examBoards": [
      {
        "name": "Uganda National Examinations Board",
        "acronym": "UNEB",
        "website": "https://www.uneb.ac.ug"
      }
    ],
    "defaultCalendar": {
      "yearStart": "02-01",
      "yearEnd": "11-30",
      "terms": [
        { "name": "First Term", "start": "02-01", "end": "05-15" },
        { "name": "Second Term", "start": "06-01", "end": "09-15" },
        { "name": "Third Term", "start": "10-01", "end": "11-30" }
      ]
    }
  },
  "formats": {
    "phone": "+256XXXXXXXXX",
    "date": "DD/MM/YYYY",
    "time": "24h"
  },
  "messaging": {
    "smsConstraints": "https://docs.schoolhub.africa/messaging/uganda-sms",
    "whatsappGuidelines": "https://docs.schoolhub.africa/messaging/uganda-whatsapp",
    "providers": ["MTN Uganda", "Airtel Uganda"]
  }
}
```

**Notes**:
- UNEB grading: Different scales for PLE, UCE, UACE
- Lower points = better (D1 is best, F9 is fail)
- Currency has no decimals (UGX)

---

### South Africa (ZA)

```json
{
  "id": "ZA",
  "name": "South Africa",
  "currency": {
    "code": "ZAR",
    "symbol": "R",
    "decimals": 2,
    "format": "1,234.56"
  },
  "education": {
    "levels": [
      {
        "key": "primary",
        "label": "Primary School (Grade R-7)",
        "gradeSystem": [
          { "grade": "7", "minScore": 80, "maxScore": 100, "points": 7, "description": "Outstanding" },
          { "grade": "6", "minScore": 70, "maxScore": 79, "points": 6, "description": "Meritorious" },
          { "grade": "5", "minScore": 60, "maxScore": 69, "points": 5, "description": "Substantial" },
          { "grade": "4", "minScore": 50, "maxScore": 59, "points": 4, "description": "Adequate" },
          { "grade": "3", "minScore": 40, "maxScore": 49, "points": 3, "description": "Moderate" },
          { "grade": "2", "minScore": 30, "maxScore": 39, "points": 2, "description": "Elementary" },
          { "grade": "1", "minScore": 0, "maxScore": 29, "points": 1, "description": "Not Achieved" }
        ]
      },
      {
        "key": "secondary",
        "label": "Secondary School (Grade 8-12)",
        "gradeSystem": [
          { "grade": "7", "minScore": 80, "maxScore": 100, "points": 7, "description": "Outstanding" },
          { "grade": "6", "minScore": 70, "maxScore": 79, "points": 6, "description": "Meritorious" },
          { "grade": "5", "minScore": 60, "maxScore": 69, "points": 5, "description": "Substantial" },
          { "grade": "4", "minScore": 50, "maxScore": 59, "points": 4, "description": "Adequate" },
          { "grade": "3", "minScore": 40, "maxScore": 49, "points": 3, "description": "Moderate" },
          { "grade": "2", "minScore": 30, "maxScore": 39, "points": 2, "description": "Elementary" },
          { "grade": "1", "minScore": 0, "maxScore": 29, "points": 1, "description": "Not Achieved" }
        ]
      }
    ],
    "examBoards": [
      {
        "name": "Department of Basic Education",
        "acronym": "DBE",
        "website": "https://www.education.gov.za"
      }
    ],
    "defaultCalendar": {
      "yearStart": "01-15",
      "yearEnd": "12-10",
      "terms": [
        { "name": "Term 1", "start": "01-15", "end": "03-31" },
        { "name": "Term 2", "start": "04-15", "end": "06-30" },
        { "name": "Term 3", "start": "07-15", "end": "09-30" },
        { "name": "Term 4", "start": "10-10", "end": "12-10" }
      ]
    }
  },
  "formats": {
    "phone": "+27XXXXXXXXX",
    "date": "YYYY/MM/DD",
    "time": "24h"
  },
  "messaging": {
    "smsConstraints": "https://docs.schoolhub.africa/messaging/southafrica-sms",
    "whatsappGuidelines": "https://docs.schoolhub.africa/messaging/southafrica-whatsapp",
    "providers": ["Vodacom", "MTN", "Cell C", "Telkom Mobile"]
  }
}
```

**Notes**:
- CAPS/NSC grading: 7-point scale (7=best, 1=fail)
- Four-term system
- Bank card primary payment
- SnapScan/Zapper for mobile payments

---

### Tanzania (TZ)

```json
{
  "id": "TZ",
  "name": "Tanzania",
  "currency": {
    "code": "TZS",
    "symbol": "TSh",
    "decimals": 0,
    "format": "1,234"
  },
  "education": {
    "levels": [
      {
        "key": "primary",
        "label": "Primary School (Std I-VII)",
        "gradeSystem": [
          { "grade": "A", "minScore": 75, "maxScore": 100, "points": 5 },
          { "grade": "B", "minScore": 60, "maxScore": 74, "points": 4 },
          { "grade": "C", "minScore": 45, "maxScore": 59, "points": 3 },
          { "grade": "D", "minScore": 30, "maxScore": 44, "points": 2 },
          { "grade": "F", "minScore": 0, "maxScore": 29, "points": 0 }
        ]
      },
      {
        "key": "ordinary_level",
        "label": "Ordinary Level (Form I-IV)",
        "gradeSystem": [
          { "grade": "A", "minScore": 75, "maxScore": 100, "points": 5, "description": "Excellent" },
          { "grade": "B", "minScore": 65, "maxScore": 74, "points": 4, "description": "Very Good" },
          { "grade": "C", "minScore": 45, "maxScore": 64, "points": 3, "description": "Good" },
          { "grade": "D", "minScore": 30, "maxScore": 44, "points": 2, "description": "Satisfactory" },
          { "grade": "F", "minScore": 0, "maxScore": 29, "points": 0, "description": "Fail" }
        ]
      },
      {
        "key": "advanced_level",
        "label": "Advanced Level (Form V-VI)",
        "gradeSystem": [
          { "grade": "A", "minScore": 75, "maxScore": 100, "points": 5 },
          { "grade": "B", "minScore": 65, "maxScore": 74, "points": 4 },
          { "grade": "C", "minScore": 45, "maxScore": 64, "points": 3 },
          { "grade": "D", "minScore": 30, "maxScore": 44, "points": 2 },
          { "grade": "S", "minScore": 25, "maxScore": 29, "points": 1, "description": "Subsidiary Pass" },
          { "grade": "F", "minScore": 0, "maxScore": 24, "points": 0 }
        ]
      }
    ],
    "examBoards": [
      {
        "name": "National Examinations Council of Tanzania",
        "acronym": "NECTA",
        "website": "https://www.necta.go.tz"
      }
    ],
    "defaultCalendar": {
      "yearStart": "01-15",
      "yearEnd": "11-30",
      "terms": [
        { "name": "First Term", "start": "01-15", "end": "05-31" },
        { "name": "Second Term", "start": "07-01", "end": "11-30" }
      ]
    }
  },
  "formats": {
    "phone": "+255XXXXXXXXX",
    "date": "DD/MM/YYYY",
    "time": "12h"
  },
  "messaging": {
    "smsConstraints": "https://docs.schoolhub.africa/messaging/tanzania-sms",
    "whatsappGuidelines": "https://docs.schoolhub.africa/messaging/tanzania-whatsapp",
    "providers": ["Vodacom Tanzania", "Airtel Tanzania", "Tigo Tanzania", "Halotel"]
  }
}
```

**Notes**:
- NECTA CSEE/ACSEE grading
- Two-term system (some schools use three terms)
- M-Pesa (Vodacom) and Tigo Pesa
- Currency has no decimals (TZS)

---

### Rwanda (RW)

```json
{
  "id": "RW",
  "name": "Rwanda",
  "currency": {
    "code": "RWF",
    "symbol": "FRw",
    "decimals": 0,
    "format": "1,234"
  },
  "education": {
    "levels": [
      {
        "key": "primary",
        "label": "Primary School (P1-P6)",
        "gradeSystem": [
          { "grade": "A", "minScore": 80, "maxScore": 100, "points": 5 },
          { "grade": "B", "minScore": 70, "maxScore": 79, "points": 4 },
          { "grade": "C", "minScore": 60, "maxScore": 69, "points": 3 },
          { "grade": "D", "minScore": 50, "maxScore": 59, "points": 2 },
          { "grade": "E", "minScore": 0, "maxScore": 49, "points": 0 }
        ]
      },
      {
        "key": "ordinary_level",
        "label": "Ordinary Level (S1-S3)",
        "gradeSystem": [
          { "grade": "A", "minScore": 80, "maxScore": 100, "points": 5 },
          { "grade": "B", "minScore": 70, "maxScore": 79, "points": 4 },
          { "grade": "C", "minScore": 60, "maxScore": 69, "points": 3 },
          { "grade": "D", "minScore": 50, "maxScore": 59, "points": 2 },
          { "grade": "E", "minScore": 40, "maxScore": 49, "points": 1 },
          { "grade": "F", "minScore": 0, "maxScore": 39, "points": 0 }
        ]
      },
      {
        "key": "advanced_level",
        "label": "Advanced Level (S4-S6)",
        "gradeSystem": [
          { "grade": "A", "minScore": 80, "maxScore": 100, "points": 5 },
          { "grade": "B", "minScore": 70, "maxScore": 79, "points": 4 },
          { "grade": "C", "minScore": 60, "maxScore": 69, "points": 3 },
          { "grade": "D", "minScore": 50, "maxScore": 59, "points": 2 },
          { "grade": "E", "minScore": 40, "maxScore": 49, "points": 1 },
          { "grade": "F", "minScore": 0, "maxScore": 39, "points": 0 }
        ]
      }
    ],
    "examBoards": [
      {
        "name": "Rwanda Education Board",
        "acronym": "REB",
        "website": "https://www.reb.rw"
      }
    ],
    "defaultCalendar": {
      "yearStart": "09-01",
      "yearEnd": "07-31",
      "terms": [
        { "name": "First Term", "start": "09-01", "end": "12-15" },
        { "name": "Second Term", "start": "01-10", "end": "04-10" },
        { "name": "Third Term", "start": "04-25", "end": "07-31" }
      ]
    }
  },
  "formats": {
    "phone": "+250XXXXXXXXX",
    "date": "DD/MM/YYYY",
    "time": "24h"
  },
  "messaging": {
    "smsConstraints": "https://docs.schoolhub.africa/messaging/rwanda-sms",
    "whatsappGuidelines": "https://docs.schoolhub.africa/messaging/rwanda-whatsapp",
    "providers": ["MTN Rwanda", "Airtel Rwanda"]
  }
}
```

**Notes**:
- REB grading: A-F scale
- Three-term system
- Mobile money (MTN MoMo, Airtel Money)
- Currency has no decimals (RWF)

---

### Zambia (ZM)

```json
{
  "id": "ZM",
  "name": "Zambia",
  "currency": {
    "code": "ZMW",
    "symbol": "ZK",
    "decimals": 2,
    "format": "1,234.56"
  },
  "education": {
    "levels": [
      {
        "key": "primary",
        "label": "Primary School (Grade 1-7)",
        "gradeSystem": [
          { "grade": "1", "minScore": 80, "maxScore": 100, "points": 5, "description": "Very Good" },
          { "grade": "2", "minScore": 70, "maxScore": 79, "points": 4, "description": "Good" },
          { "grade": "3", "minScore": 60, "maxScore": 69, "points": 3, "description": "Satisfactory" },
          { "grade": "4", "minScore": 50, "maxScore": 59, "points": 2, "description": "Fairly Satisfactory" },
          { "grade": "5", "minScore": 40, "maxScore": 49, "points": 1, "description": "Fair" },
          { "grade": "9", "minScore": 0, "maxScore": 39, "points": 0, "description": "Fail" }
        ]
      },
      {
        "key": "junior_secondary",
        "label": "Junior Secondary (Grade 8-9)",
        "gradeSystem": [
          { "grade": "1", "minScore": 75, "maxScore": 100, "points": 5 },
          { "grade": "2", "minScore": 65, "maxScore": 74, "points": 4 },
          { "grade": "3", "minScore": 55, "maxScore": 64, "points": 3 },
          { "grade": "4", "minScore": 50, "maxScore": 54, "points": 2 },
          { "grade": "5", "minScore": 40, "maxScore": 49, "points": 1 },
          { "grade": "9", "minScore": 0, "maxScore": 39, "points": 0 }
        ]
      },
      {
        "key": "senior_secondary",
        "label": "Senior Secondary (Grade 10-12)",
        "gradeSystem": [
          { "grade": "1", "minScore": 75, "maxScore": 100, "points": 5 },
          { "grade": "2", "minScore": 65, "maxScore": 74, "points": 4 },
          { "grade": "3", "minScore": 55, "maxScore": 64, "points": 3 },
          { "grade": "4", "minScore": 50, "maxScore": 54, "points": 2 },
          { "grade": "5", "minScore": 45, "maxScore": 49, "points": 1 },
          { "grade": "6", "minScore": 40, "maxScore": 44, "points": 1 },
          { "grade": "9", "minScore": 0, "maxScore": 39, "points": 0 }
        ]
      }
    ],
    "examBoards": [
      {
        "name": "Examinations Council of Zambia",
        "acronym": "ECZ",
        "website": "https://www.exams-council.org.zm"
      }
    ],
    "defaultCalendar": {
      "yearStart": "01-15",
      "yearEnd": "12-10",
      "terms": [
        { "name": "First Term", "start": "01-15", "end": "04-15" },
        { "name": "Second Term", "start": "05-01", "end": "08-15" },
        { "name": "Third Term", "start": "09-01", "end": "12-10" }
      ]
    }
  },
  "formats": {
    "phone": "+260XXXXXXXXX",
    "date": "DD/MM/YYYY",
    "time": "12h"
  },
  "messaging": {
    "smsConstraints": "https://docs.schoolhub.africa/messaging/zambia-sms",
    "whatsappGuidelines": "https://docs.schoolhub.africa/messaging/zambia-whatsapp",
    "providers": ["MTN Zambia", "Airtel Zambia", "Zamtel"]
  }
}
```

**Notes**:
- ECZ grading: 1-9 scale (1=best, 9=fail)
- Three-term system
- Mobile money (MTN MoMo, Airtel Money)

---

### Zimbabwe (ZW)

```json
{
  "id": "ZW",
  "name": "Zimbabwe",
  "currency": {
    "code": "ZWL",
    "symbol": "Z$",
    "decimals": 2,
    "format": "1,234.56"
  },
  "education": {
    "levels": [
      {
        "key": "primary",
        "label": "Primary School (Grade 1-7)",
        "gradeSystem": [
          { "grade": "A", "minScore": 75, "maxScore": 100, "points": 5 },
          { "grade": "B", "minScore": 60, "maxScore": 74, "points": 4 },
          { "grade": "C", "minScore": 50, "maxScore": 59, "points": 3 },
          { "grade": "D", "minScore": 40, "maxScore": 49, "points": 2 },
          { "grade": "E", "minScore": 30, "maxScore": 39, "points": 1 },
          { "grade": "U", "minScore": 0, "maxScore": 29, "points": 0, "description": "Ungraded" }
        ]
      },
      {
        "key": "o_level",
        "label": "Ordinary Level (Form 1-4)",
        "gradeSystem": [
          { "grade": "A*", "minScore": 90, "maxScore": 100, "points": 1, "description": "Distinction" },
          { "grade": "A", "minScore": 80, "maxScore": 89, "points": 2 },
          { "grade": "B", "minScore": 70, "maxScore": 79, "points": 3 },
          { "grade": "C", "minScore": 60, "maxScore": 69, "points": 4 },
          { "grade": "D", "minScore": 50, "maxScore": 59, "points": 5 },
          { "grade": "E", "minScore": 40, "maxScore": 49, "points": 6 },
          { "grade": "U", "minScore": 0, "maxScore": 39, "points": 0, "description": "Ungraded" }
        ]
      },
      {
        "key": "a_level",
        "label": "Advanced Level (Lower 6, Upper 6)",
        "gradeSystem": [
          { "grade": "A", "minScore": 80, "maxScore": 100, "points": 5 },
          { "grade": "B", "minScore": 70, "maxScore": 79, "points": 4 },
          { "grade": "C", "minScore": 60, "maxScore": 69, "points": 3 },
          { "grade": "D", "minScore": 50, "maxScore": 59, "points": 2 },
          { "grade": "E", "minScore": 40, "maxScore": 49, "points": 1 },
          { "grade": "U", "minScore": 0, "maxScore": 39, "points": 0 }
        ]
      }
    ],
    "examBoards": [
      {
        "name": "Zimbabwe School Examinations Council",
        "acronym": "ZIMSEC",
        "website": "https://www.zimsec.co.zw"
      }
    ],
    "defaultCalendar": {
      "yearStart": "01-15",
      "yearEnd": "12-05",
      "terms": [
        { "name": "First Term", "start": "01-15", "end": "04-05" },
        { "name": "Second Term", "start": "05-01", "end": "08-10" },
        { "name": "Third Term", "start": "09-05", "end": "12-05" }
        ]
    }
  },
  "formats": {
    "phone": "+263XXXXXXXXX",
    "date": "DD/MM/YYYY",
    "time": "12h"
  },
  "messaging": {
    "smsConstraints": "https://docs.schoolhub.africa/messaging/zimbabwe-sms",
    "whatsappGuidelines": "https://docs.schoolhub.africa/messaging/zimbabwe-whatsapp",
    "providers": ["Econet", "NetOne", "Telecel Zimbabwe"]
  }
}
```

**Notes**:
- ZIMSEC O-Level/A-Level grading
- O-Level: Lower points = better (A*=1, U=0)
- Three-term system
- Mobile money (EcoCash, OneMoney)

---

### Egypt (EG)

```json
{
  "id": "EG",
  "name": "Egypt",
  "currency": {
    "code": "EGP",
    "symbol": "E£",
    "decimals": 2,
    "format": "1,234.56"
  },
  "education": {
    "levels": [
      {
        "key": "primary",
        "label": "Primary School (Grade 1-6)",
        "gradeSystem": [
          { "grade": "Excellent", "minScore": 85, "maxScore": 100, "points": 5 },
          { "grade": "Very Good", "minScore": 75, "maxScore": 84, "points": 4 },
          { "grade": "Good", "minScore": 65, "maxScore": 74, "points": 3 },
          { "grade": "Acceptable", "minScore": 50, "maxScore": 64, "points": 2 },
          { "grade": "Weak", "minScore": 30, "maxScore": 49, "points": 1 },
          { "grade": "Fail", "minScore": 0, "maxScore": 29, "points": 0 }
        ]
      },
      {
        "key": "preparatory",
        "label": "Preparatory School (Grade 7-9)",
        "gradeSystem": [
          { "grade": "Excellent", "minScore": 85, "maxScore": 100, "points": 5 },
          { "grade": "Very Good", "minScore": 75, "maxScore": 84, "points": 4 },
          { "grade": "Good", "minScore": 65, "maxScore": 74, "points": 3 },
          { "grade": "Acceptable", "minScore": 50, "maxScore": 64, "points": 2 },
          { "grade": "Weak", "minScore": 30, "maxScore": 49, "points": 1 },
          { "grade": "Fail", "minScore": 0, "maxScore": 29, "points": 0 }
        ]
      },
      {
        "key": "secondary",
        "label": "Secondary School (Grade 10-12)",
        "gradeSystem": [
          { "grade": "A+", "minScore": 97, "maxScore": 100, "points": 4.0 },
          { "grade": "A", "minScore": 93, "maxScore": 96, "points": 3.7 },
          { "grade": "A-", "minScore": 89, "maxScore": 92, "points": 3.3 },
          { "grade": "B+", "minScore": 85, "maxScore": 88, "points": 3.0 },
          { "grade": "B", "minScore": 80, "maxScore": 84, "points": 2.7 },
          { "grade": "B-", "minScore": 75, "maxScore": 79, "points": 2.3 },
          { "grade": "C+", "minScore": 70, "maxScore": 74, "points": 2.0 },
          { "grade": "C", "minScore": 65, "maxScore": 69, "points": 1.7 },
          { "grade": "C-", "minScore": 60, "maxScore": 64, "points": 1.3 },
          { "grade": "D+", "minScore": 55, "maxScore": 59, "points": 1.0 },
          { "grade": "D", "minScore": 50, "maxScore": 54, "points": 0.7 },
          { "grade": "F", "minScore": 0, "maxScore": 49, "points": 0.0 }
        ]
      }
    ],
    "examBoards": [
      {
        "name": "Ministry of Education (Thanaweya Amma)",
        "acronym": "MoE",
        "website": "https://www.moe.gov.eg"
      }
    ],
    "defaultCalendar": {
      "yearStart": "09-15",
      "yearEnd": "06-15",
      "terms": [
        { "name": "First Term", "start": "09-15", "end": "01-31" },
        { "name": "Second Term", "start": "02-01", "end": "06-15" }
      ]
    }
  },
  "formats": {
    "phone": "+20XXXXXXXXXX",
    "date": "DD/MM/YYYY",
    "time": "12h"
  },
  "messaging": {
    "smsConstraints": "https://docs.schoolhub.africa/messaging/egypt-sms",
    "whatsappGuidelines": "https://docs.schoolhub.africa/messaging/egypt-whatsapp",
    "providers": ["Vodafone Egypt", "Orange Egypt", "Etisalat Egypt", "WE (Telecom Egypt)"]
  }
}
```

**Notes**:
- Thanaweya Amma (secondary certificate)
- Primary/Preparatory: Text grades (Excellent, Very Good, etc.)
- Secondary: GPA-style (A+, A, A-, etc.)
- Two-term system

---

## Implementation Notes

### Database Schema
```sql
CREATE TABLE country_presets (
  id TEXT PRIMARY KEY, -- ISO 3166-1 alpha-2
  name TEXT NOT NULL,
  currency JSONB NOT NULL,
  education JSONB NOT NULL,
  formats JSONB NOT NULL,
  messaging JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Seed with all country presets above
```

### Usage in Onboarding
1. User selects country from dropdown
2. System loads preset from `country_presets` table
3. Auto-populates:
   - Currency symbol/format
   - Phone number mask
   - Default academic calendar
   - Default grading scale (can edit)
4. Stores `country_id` on `tenants` table

### FX Handling (for Owner Analytics)
```typescript
// External FX API (daily cache)
interface FXRates {
  base: 'USD' | 'EUR';
  date: string;
  rates: Record<string, number>; // e.g., { "KES": 129.50, "NGN": 775.30 }
}

// Cache in Redis/DB for 24h
// Convert for analytics only, never store in invoices
```

### Messaging Docs Structure
Each country messaging doc should include:
- SMS sender ID requirements
  - Alpha vs numeric IDs
  - Registration process & timelines
  - Naming constraints
  - Shortcode availability
- WhatsApp Business API
  - Template submission process
  - Approval timelines
  - Naming conventions
  - Rejection reasons
- Delivery rates by operator
- Cost per message (indicative)
- Support contact

---

## Acceptance Criteria

- ✅ All 10 countries seeded in database
- ✅ Country selection auto-applies currency, grading, calendar
- ✅ Phone masks enforce correct format per country
- ✅ Grading scales editable but pre-filled correctly
- ✅ FX rates fetched daily, cached, used only for analytics
- ✅ Messaging docs linked per country
- ✅ Owner Console shows messaging constraints per country
- ✅ Date/time formats respect country preference
- ✅ Currencies display with correct symbol and decimals
- ✅ Education levels map correctly to country structure
