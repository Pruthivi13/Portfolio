# Personal Portfolio — Pruthiviraj Sahu

A modern, responsive personal portfolio website built with **React 19** and **Vite 7**. Features a retro, monochrome, brutalist aesthetic paired with an interactive WebGL `LineWaves` background, dark/light theme support, PWA offline caching, accessibility enhancements, and JSON-driven content management.

## 🚀 Features

- **JSON-driven content** — Manage hero, navigation, quick links, projects, skills, experience, education, certifications, and footer data via `src/data/*.json`
- **Interactive WebGL hero background** — Lazy-loaded `LineWaves` shader (`ogl`) that adapts to light/dark themes, responds to pointer movement, pauses off-screen or in background tabs, and respects `prefers-reduced-motion`
- **Filterable project showcase** — Category filtering (`All`, `Full-Stack & AI`, `Frontend / UI`), lazy-loaded optimized screenshots, feature highlights, and live/GitHub links
- **Structured skills & timeline** — Categorized tech stack (`Languages`, `Backend & APIs`, `Frontend & UI`, `AI & Systems`, `Databases & Testing`, `Creative & Media`), work/education timelines, and verifiable certifications
- **Dark & light mode** — Automatic system preference detection with persistent `localStorage` toggling (`src/utils/theme.js`)
- **PWA support** — Web app manifest (`public/manifest.json`), app icons, and a network-first Service Worker (`public/sw.js`) with offline navigation fallback
- **Accessibility & responsiveness** — Skip-to-content link, semantic landmarks, keyboard-accessible mobile drawer (`Escape` + `inert` + focus restoration), and Space Grotesk / Inter typography
- **Automated testing** — Node test suite (`node --test`) verifying SSR rendering, JSON data integrity, project filtering, service worker caching, and theme/WebGL utilities

## 🛠️ Tech Stack

- **Frontend:** React 19, Vite 7, Vanilla CSS (`src/styles/globals.css` & component stylesheets), Tailwind CSS v4
- **Graphics / WebGL:** OGL (`ogl`) custom GLSL `LineWaves` shader
- **Content & Assets:** JSON data modules, SVG profile graphics, optimized PNG project previews
- **Quality & Tooling:** ESLint 9, Node.js built-in test runner (`node --test`)
- **PWA & Hosting:** Service Worker + Web Manifest, configured for **Vercel** and **Netlify**

## 📁 Project Structure

```
├── public/
│   ├── icons/                # PWA SVG & PNG icons
│   ├── manifest.json         # Web app manifest
│   ├── resume.pdf            # Local fallback resume asset
│   └── sw.js                 # Network-first Service Worker
├── src/
│   ├── assets/
│   │   ├── profile/          # Logo and avatar SVGs
│   │   └── projects/         # Optimized project screenshots
│   ├── components/           # UI sections, Navbar, DarkModeToggle, LineWaves & AnimatedBackground
│   ├── data/                 # JSON content files
│   │   ├── hero.json
│   │   ├── navigation.json
│   │   ├── quicklinks.json
│   │   ├── projects.json
│   │   ├── skills.json
│   │   ├── experience.json   # Work experience, education & certifications
│   │   └── footer.json
│   ├── styles/
│   │   └── globals.css       # Design tokens, typography & layout utilities
│   ├── utils/
│   │   ├── lineWavesMath.js  # Color parsing & mouse coordinate normalization
│   │   ├── projects.js       # Category extraction & filtering helpers
│   │   └── theme.js          # Theme persistence & system preference sync
│   ├── App.jsx
│   └── main.jsx
├── tests/                    # Node test suite (SSR, data integrity, filters, SW, utils)
├── index.html                # SEO/OpenGraph metadata, fonts & initial theme script
├── netlify.toml              # Netlify build & SPA redirect config
├── vercel.json               # Vercel build & SPA rewrite config
└── vite.config.js            # Vite config with vendor & WebGL manual chunking
```

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview

# Run linter
npm run lint

# Run automated tests
npm test
```

## 📝 Content Management

All portfolio content is managed through JSON files in `src/data/`:

- **`hero.json`** — Greeting, role subtitle, tech stack summary, bio, and CTA buttons (including Google Drive resume link)
- **`navigation.json`** — Top navigation bar links
- **`quicklinks.json`** — Quick access links (GitHub, LinkedIn, Resume, Email, YouTube)
- **`projects.json`** — Project cards, categories, highlights, tech tags, screenshots, and links
- **`skills.json`** — Categorized skills and technologies
- **`experience.json`** — Work experience, education history, and certifications with credential IDs/URLs
- **`footer.json`** — Contact details, copyright, tagline, and social links

## 🎨 Customization

1. Replace `src/assets/profile/logo.svg` and `src/assets/profile/avatar.svg` with your own branding/portrait
2. Add project screenshots to `src/assets/projects/` and reference their filenames in `src/data/projects.json`
3. Update JSON files in `src/data/` with your personal information and links
4. Update `public/manifest.json` and `public/icons/` for your PWA branding (and optionally `public/resume.pdf` if linking locally)

## 📦 Deployment

The repository includes configuration for both **Vercel** (`vercel.json`) and **Netlify** (`netlify.toml`) with SPA routing rewrites:

```bash
# Deploy to Vercel
vercel
```

Or connect your GitHub repository to Vercel or Netlify for automatic builds (`npm run build`, output directory `dist`).

## 📄 License

MIT License - Feel free to use this template for your own portfolio!

---

Built by Pruthiviraj Sahu
