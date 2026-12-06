# Student Attendance Monitoring System (AttendFlow)

A modern, mobile-first, responsive **Student Attendance Monitoring System** frontend prototype built with plain **HTML, CSS, and Vanilla JavaScript**. Features a shadcn/ui & Magic UI inspired design system, GSAP-powered Tinder-style swipe attendance, Sonner-style toast notifications, SweetAlert2 confirmations, Lenis smooth scrolling, AOS, and Lottie loading animations.

## Tech Stack (Vanilla Web + CDN)
- **Icons:** Phosphor Icons (`@phosphor-icons/web`)
- **Typography:** Poppins (Google Fonts)
- **Animations & Physics:** GSAP 3, AOS, Lottie-Web
- **Smooth Scroll:** Lenis
- **Modals & Toasts:** SweetAlert2 + Custom Vanilla JS Sonner Toast Engine
- **Persistence:** `localStorage` via a Repository layer structured for easy **Supabase** migration.

## How to Run Locally

> **Recommended:** Serve via a local HTTP server so relative paths and module assets behave identically to mobile/production hosting.

### Option 1: VS Code Live Server
1. Open the `attendance-system/` folder in VS Code.
2. Install the **Live Server** extension.
3. Right-click `index.html` (or `login.html`) and click **Open with Live Server**.

### Option 2: Node.js (`npx serve`)
```bash
cd attendance-system
npx serve .