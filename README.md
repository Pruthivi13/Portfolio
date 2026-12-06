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

### Update the portfolio from your phone

1. Open the editor in Safari or Chrome. Tap **Login with GitHub** and sign in as `Pruthivi13`. Bookmark this page for future edits. [Open Portfolio Studio](https://portfolio-ivory-sigma-60.vercel.app/admin/)
2. Under **Contents → Portfolio Content**, open the entry you want. Use the chevron beside a list item to expand it. Tap the eye icon to show the draft preview, then scroll below the form to see it on a phone.
3. Tap **Save** to keep your edit as a draft. **Changes saved** confirms the save. When you're ready to update the public site, tap **Publish → Publish now** to merge the draft into `main`. [Decap publishing workflow](https://decapcms.org/docs/editorial-workflows/)
4. After the production deployment finishes, refresh the public site and check your edits. If they are missing, check whether the draft still has an open pull request or whether the deployment is still building. [Live portfolio](https://portfolio-ivory-sigma-60.vercel.app/) · [GitHub pull requests](https://github.com/Pruthivi13/Portfolio/pulls) · [Vercel dashboard](https://vercel.com/dashboard)

#### Open a specific editor

- Update your greeting, bio, profile illustration, résumé, or hero buttons. [Hero, Profile & Résumé](https://portfolio-ivory-sigma-60.vercel.app/admin/#/collections/portfolio/entries/hero)
- Add a project or edit its description, screenshot, demo, and source links. [Projects](https://portfolio-ivory-sigma-60.vercel.app/admin/#/collections/portfolio/entries/projects)
- Add skills or reorganize skill categories. [Technical Skills](https://portfolio-ivory-sigma-60.vercel.app/admin/#/collections/portfolio/entries/skills)
- Update work history, education, or credentials. [Experience, Education & Certifications](https://portfolio-ivory-sigma-60.vercel.app/admin/#/collections/portfolio/entries/experience)
- Update social links and footer details. [Contact & Social Links](https://portfolio-ivory-sigma-60.vercel.app/admin/#/collections/portfolio/entries/contact)
- Update the quick-access links for GitHub, LinkedIn, résumé, email, or YouTube. [Quick Links](https://portfolio-ivory-sigma-60.vercel.app/admin/#/collections/portfolio/entries/quicklinks)

To replace your résumé, upload a PDF under **Résumé PDF Upload** or edit **External Résumé URL**. If both are set, the uploaded PDF takes priority. Use PNG, JPG, or WebP for images and keep uploads under 5 MB.

The temporary Wi-Fi preview is read-only. Use the [hosted editor](https://portfolio-ivory-sigma-60.vercel.app/admin/) to save and publish changes.

### Content files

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
