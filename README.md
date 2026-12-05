# 📍 FindIt — Virtual Lost & Found Board

<div align="center">

![FindIt Banner](assets/screenshots/banner.png)

**A community-powered lost & found board for schools, apartments, coaching centres and beyond.**

[![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/HTML)
[![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/CSS)
[![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)](LICENSE)

🏆 **Built for NYPO Vibe Coding Examination**

[Live Demo](#) · [Report Bug](../../issues) · [Request Feature](../../issues)

</div>

---

## 📖 Project Overview

Every school, apartment society, coaching centre, and community has items that go missing every day — water bottles, ID cards, keys, bags, electronics, books. These items often sit unclaimed because there is no central, easy-to-use place to report or search for them.

**FindIt** solves this by providing a beautiful, zero-setup web board where anyone can:

- Report a **lost** or **found** item in seconds
- Browse and search all reports instantly
- Claim an item safely without exposing personal contact details
- Mark items as **returned** when they are reunited with their owner
- Let the built-in **match engine** automatically suggest possible lost ↔ found pairs

No server. No database. No login. Just open `index.html` and go.

---

## ✨ Features

### Core Features
| Feature | Description |
|---|---|
| 📝 **Report Items** | Submit lost or found reports with a validated, polished form |
| 🔍 **Live Search** | Instant search across name, category, location and description |
| 🎛️ **Smart Filters** | Filter by status (Lost / Found) and category simultaneously |
| 📊 **Sort Options** | Newest, Oldest, A→Z, Z→A |
| 🙋 **Safe Claiming** | "This Is Mine" button opens a private claim form — contact details are never shown publicly |
| ✅ **Mark Returned** | One-click confirmation moves an item to the Returned section |
| 🤖 **Auto Match Engine** | Scores lost ↔ found pairs by name, category and location similarity |

### Bonus Features
| Feature | Description |
|---|---|
| 📸 **Image Upload** | Drag-and-drop or click to upload; stored as Base64 in localStorage |
| 🌙 **Dark Mode** | Full dark theme with smooth transition; preference saved across sessions |
| 📈 **Statistics Dashboard** | Live counters for Total, Lost, Found and Returned items |
| ⬇️ **Export JSON** | Download all listings as a clean JSON file |
| 🔔 **Toast Notifications** | Non-intrusive success, warning and error notifications |
| 📭 **Empty States** | Friendly illustrated placeholders when no items exist |
| ⏳ **Skeleton Loader** | Shimmer skeleton cards shown while content loads |
| 📱 **Hamburger Menu** | Fully functional mobile navigation |
| ♿ **Accessibility** | ARIA labels, keyboard navigation, focus management, semantic HTML |

---

## 🛠️ Technologies Used

| Technology | Purpose |
|---|---|
| **HTML5** | Semantic markup, ARIA accessibility, form structure |
| **CSS3** | Custom properties, glassmorphism, responsive grid, animations |
| **Vanilla JavaScript (ES6+)** | App state, rendering, match engine, event handling |
| **LocalStorage API** | Persistent data — listings, claims, images, theme preference |
| **Google Fonts (Inter)** | Modern, professional typography |

**Zero external dependencies.** No frameworks, no build tools, no CDN libraries.

---

## 🚀 Installation & Setup

### Option 1 — Direct Open (Recommended)
```bash
# Clone the repository
git clone https://github.com/yourusername/virtual-lost-found.git

# Navigate to the project
cd virtual-lost-found

# Open in browser — that's it!
open index.html         # macOS
start index.html        # Windows
xdg-open index.html     # Linux
```

### Option 2 — Live Server (VS Code)
1. Install the **Live Server** extension in VS Code
2. Right-click `index.html`
3. Select **Open with Live Server**

### Option 3 — GitHub Pages
1. Push the repository to GitHub
2. Go to **Settings → Pages**
3. Set source to `main` branch, `/ (root)`
4. Your app will be live at `https://yourusername.github.io/virtual-lost-found/`

---

## 📁 Folder Structure

```
virtual-lost-found/
│
├── index.html          # Application shell — all screens, modals, semantic HTML
├── style.css           # Complete stylesheet — design system, components, responsive
├── script.js           # Application logic — state, rendering, match engine, events
├── README.md           # This file
│
└── assets/
    ├── images/         # Place any static images here
    └── screenshots/    # App screenshots for README and portfolio
        ├── banner.png
        ├── dashboard.png
        ├── listings.png
        ├── report-form.png
        ├── matches.png
        ├── dark-mode.png
        └── mobile.png
```

---

## 🏗️ Architecture & Code Design

### Module Pattern
The JavaScript is split into four clean modules:

```
StorageManager   — All localStorage read/write operations
Toast            — Notification system (show, dismiss, auto-expire)
Modal            — Open/close modals, focus trapping, keyboard dismiss
Validator        — Field-level validation with error display
MatchEngine      — Tokenised string similarity scoring (lost ↔ found)
App (IIFE)       — State management, rendering, event wiring
```

### Data Model
Each listing stored in localStorage follows this schema:
```json
{
  "id":           "lxk3r7abc",
  "status":       "lost | found",
  "name":         "Blue Water Bottle",
  "category":     "Water Bottle",
  "date":         "2025-01-15",
  "location":     "Library, Block B",
  "description":  "Blue Nalgene bottle with stickers on the side.",
  "reporterName": "Dikshith",
  "image":        "data:image/jpeg;base64,...",
  "returned":     false,
  "createdAt":    "2025-01-15T10:30:00.000Z"
}
```

### Match Engine Algorithm
```
score = (nameSimilarity × 0.5) + (categoryMatch × 0.5) + (locationSimilarity × 0.4) + (descSimilarity × 0.3)
```
- Pairs scoring ≥ 0.35 are shown as possible matches
- Similarity is calculated by tokenising strings and finding overlapping words
- Results are sorted by score and capped at 6 matches

---

## 📸 Screenshots

### Dashboard & Hero
![Dashboard](assets/screenshots/dashboard.png)

### Active Listings
![Listings](assets/screenshots/listings.png)

### Report Form
![Report Form](assets/screenshots/report-form.png)

### Auto Match Engine
![Matches](assets/screenshots/matches.png)

### Dark Mode
![Dark Mode](assets/screenshots/dark-mode.png)

### Mobile View
![Mobile](assets/screenshots/mobile.png)

> **Note:** Add actual screenshots to `assets/screenshots/` and update the paths above.

---

## 🎮 How It Works — User Journey

```
1. USER OPENS APP
   └── Skeleton loader → Listings appear with animation

2. REPORT AN ITEM
   └── Click "+ Report Item"
   └── Fill validated form (name, category, date, location, description)
   └── Upload optional photo (drag & drop supported)
   └── Submit → Toast notification → Card appears instantly

3. BROWSE & SEARCH
   └── Type in search bar → Results filter in real time
   └── Use dropdowns to filter by status or category
   └── Sort by newest, oldest, or alphabetically

4. AUTO MATCHING
   └── Engine compares all lost vs found items
   └── Scores pairs by name, category, location similarity
   └── Displays matches with percentage confidence

5. CLAIM AN ITEM
   └── Click "This Is Mine"
   └── Enter reason, unique feature, and private contact
   └── Claim stored in localStorage — reporter notified (UI only)

6. MARK AS RETURNED
   └── Click "✓ Returned" on any active listing
   └── Confirmation modal prevents accidents
   └── Card moves to Returned section — counter updates

7. EXPORT DATA
   └── Click ⬇️ in navbar
   └── JSON file downloads instantly

8. DARK MODE
   └── Click 🌙 to toggle
   └── Preference remembered across sessions
```

---

## ♿ Accessibility

- Semantic HTML5 elements (`<header>`, `<main>`, `<section>`, `<article>`, `<nav>`, `<footer>`)
- All interactive elements have descriptive `aria-label` attributes
- `aria-live` regions for dynamic content (listings, matches)
- `role="dialog"` and `aria-modal="true"` on all modals
- Keyboard navigation: `Tab`, `Enter`, `Space`, `Escape` all work correctly
- Visible focus indicators on all focusable elements (`:focus-visible`)
- High contrast text meeting WCAG AA guidelines
- `role="alert"` on form error messages for screen reader announcements
- `role="radiogroup"` on status toggle buttons

---

## 🔐 Privacy & Safety

- **No phone numbers or emails are displayed publicly**
- Claim contact information is stored in localStorage but never rendered on cards
- In a production version, claims would be sent privately to the reporter via backend API
- All user-generated content is escaped with `escapeHTML()` to prevent XSS

---

## 🧪 Testing Checklist

- [x] Form validates all required fields with inline error messages
- [x] Search filters results instantly without page reload
- [x] All three dropdowns (status, category, sort) work independently and together
- [x] Image upload previews immediately and persists after modal close
- [x] Items persist after full page refresh (localStorage)
- [x] Dark mode persists after refresh
- [x] Returned items move to separate section
- [x] Stats counters animate and update correctly
- [x] Match engine shows relevant pairs
- [x] Export downloads valid JSON
- [x] Mobile hamburger menu opens and closes
- [x] All modals close on backdrop click and Escape key
- [x] No XSS — all rendered content is escaped

---

## 🔮 Future Improvements

| Feature | Description |
|---|---|
| 🔥 **Firebase Integration** | Real-time database so everyone in a community shares the same board |
| 💬 **In-app Messaging** | Private chat between reporter and claimer without exposing contacts |
| 🤖 **AI Image Recognition** | Automatically tag category from uploaded photo using TensorFlow.js |
| 📧 **Email Notifications** | Notify reporters when a claim is submitted (via EmailJS or backend) |
| 👨‍💼 **Admin Dashboard** | Moderation panel to approve, remove, or flag listings |
| 🗺️ **Map View** | Plot item locations on an interactive map |
| 📱 **PWA Support** | Installable app with offline capability and push notifications |
| 🏷️ **QR Code Tags** | Generate printable QR codes for physical boards linking to digital listings |
| 📊 **Analytics** | Weekly reports, most common lost items, return rate trends |
| 🌐 **Multi-language** | i18n support for regional communities |

---

## 🤝 Contributing

Contributions, issues and feature requests are welcome!

1. Fork the project
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 👨‍💻 Author

**Dikshith** — NYPO Vibe Coding Examination, 2025

- GitHub: [@yourusername](https://github.com/yourusername)

---

## 📄 License

This project is licensed under the **MIT License**.

```
MIT License

Copyright (c) 2025 Dikshith

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
```

---

<div align="center">

Made with ❤️ for communities everywhere

⭐ Star this repo if you found it useful!

</div>
