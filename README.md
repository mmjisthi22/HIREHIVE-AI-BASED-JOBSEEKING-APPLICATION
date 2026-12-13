# HireHive — AI-Based Job-Seeking Application

HireHive is a full-stack React and Supabase job-seeking and recruitment platform that connects job seekers with employers and enhances hiring decisions with AI-powered eligibility analysis, skill-gap detection, and candidate-fit prediction.

---

## Main Features

### For Job Seekers
- **Account & Profile Management**: Create and update a professional profile with photo, cover image, bio, skills, languages, work experience, education, CV, and cover letter uploads.
- **Smart Job Discovery**: Browse active job postings with full-text search, autocomplete suggestions, and multi-criteria filtering (job title, location, company, experience level, and job type).
- **One-Click Applications & Tracking**: Apply to active roles with duplicate-application protection, track statuses (`Applied`, `Short Listed`, `Selected for Interview`, `Rejected`), and withdraw eligible applications.
- **AI Career Studio (`/ai-tools`)**:
  - **AI Skill Gap Analyzer**: Compare your profile against any active HireHive posting or a custom target role to inspect matched skills, missing skill gaps, and actionable next steps.
  - **Candidate Fit Predictions**: Automatically ranks active job postings by predicted fit against your profile.
- **Per-Job AI Eligibility Scoring**: Check your match percentage and skill alignment directly on job cards (`/jobs`) and job detail pages (`/jobs/:id`).
- **Real-Time Notifications**: Receive instant notifications when submitting applications or when employers shortlist, invite, or update your application status.

### For Employers
- **Company Profile Management**: Build and update your company profile with logo, cover banner, industry, location, website, and About Us details.
- **Job Posting Management (`/job-management`)**: Create, edit, publish/draft, search, filter, and delete job postings with salary range sliders and a sanitized rich-text editor.
- **Applicants Management (`/applicants-management`)**: Review candidates per posting, filter by skills and years of experience, inspect complete candidate profiles and documents, run **AI Candidate Fit Predictions**, and shortlist, invite for interview, or reject applicants.
- **Recruitment Analytics (`/analytics`)**: Track total and active job posts, total applications, interview conversion rate, application status distribution (Doughnut chart), and applications per job opening (Bar chart).

### Platform & Security
- **Role-Based Access Control (RBAC)**: Strict route protection separates guest, job seeker, and employer routes with automatic profile-completion redirects.
- **Single-Device Session Tracking**: Cryptographically generated session tokens (`crypto.getRandomValues`) with automatic expiration cleanup and manual session sign-out.
- **XSS & URL Sanitization**: Rich-text HTML descriptions are sanitized before saving and rendering, and external links are restricted to safe `http://` and `https://` URLs.

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend Framework | React 19 + Vite 7 |
| Routing | React Router DOM 7 (with route-level `React.lazy` code splitting) |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) + Sora Typography |
| Icons | Lucide React |
| Data Visualization | Chart.js 4 + `react-chartjs-2` |
| Backend & Storage | Supabase (`@supabase/supabase-js`) |
| Password Hashing | `bcryptjs` |
| AI Analysis | DeepSeek Chat API (via optional proxy or local key) with built-in deterministic skill-gap & fit fallback engine |
| Linting | ESLint 9 (`@eslint/js`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`) |

---

## Folder Structure

```text
HIREHIVE-AI-BASED-JOBSEEKING-APPLICATION/
├── public/
│   └── icon.svg                        # Brand favicon
├── src/
│   ├── assets/
│   │   ├── background.svg              # Lightweight vector brand glow
│   │   ├── icon.svg
│   │   └── logo.svg
│   ├── components/
│   │   ├── ConfirmDialog.jsx           # Accessible confirmation modal
│   │   ├── ErrorBoundary.jsx           # Application-wide React error boundary
│   │   ├── LoadingSpinner.jsx          # Standardised loading state
│   │   ├── NavigationBar.jsx           # Responsive role-aware navbar & mobile drawer
│   │   └── ProtectedRoute.jsx          # Auth, RBAC, and profile-completion guard
│   ├── contexts/
│   │   ├── AuthContext.jsx             # Auth provider and session lifecycle
│   │   ├── ToastContext.jsx            # Global toast notification provider
│   │   ├── useAuth.js                  # Auth context hook
│   │   └── useToast.js                 # Toast notification hook
│   ├── hooks/
│   │   └── useEligibilityCheck.js      # Job card eligibility check state hook
│   ├── pages/
│   │   ├── AI_Tools.jsx                # AI Skill Gap Analyzer & Fit Predictions
│   │   ├── Analytics.jsx               # Employer analytics & Chart.js dashboards
│   │   ├── Applicants_Management.jsx   # Employer applicant review & AI fit scoring
│   │   ├── Custom_Profile.jsx          # Job seeker profile create/edit form
│   │   ├── Custom_Profile_Employee.jsx # Employer company profile create/edit form
│   │   ├── Employer_Profile.jsx        # Company profile view
│   │   ├── Find-Jobs.jsx               # Public job search, filters, and AI scoring
│   │   ├── Home.jsx                    # Landing page with functional job search
│   │   ├── Job_Management.jsx          # Employer job CRUD & rich-text editor
│   │   ├── Job_Seeker_Nortification.jsx# Job seeker notification inbox
│   │   ├── Job_Seeker_Profile.jsx      # Job seeker profile view
│   │   ├── JobDetails.jsx              # Full job view, apply flow & AI analysis
│   │   ├── Login.jsx                   # Sign-in and registration page (/login, /register)
│   │   ├── My_Application.jsx          # Job seeker application tracker
│   │   ├── NotFound.jsx                # 404 fallback page
│   │   ├── Profile.jsx                 # Account details & session management
│   │   └── VerifyEmail.jsx             # Account verification info page
│   ├── services/
│   │   ├── aiEligibilityService.js     # AI eligibility, skill-gap & fit prediction engine
│   │   └── authService.js              # Custom auth & session service
│   ├── utils/
│   │   ├── passwordUtils.js            # Password strength validation & bcrypt helpers
│   │   ├── profileCheck.js             # Job seeker / employer profile existence checks
│   │   └── sanitize.js                 # HTML sanitizer, URL validator & formatters
│   ├── App.css                         # Tailwind v4 setup, theme tokens & custom styles
│   ├── App.jsx                         # Router, lazy routes & providers
│   ├── main.jsx                        # Application entry point
│   └── supabaseClient.js               # Validated Supabase client initialization
├── .env.example                        # Environment variable template
├── .gitignore
├── eslint.config.js
├── index.html
├── package.json
└── vite.config.js
```

---

## Prerequisites

- **Node.js**: v18.18+ (v20 LTS or newer recommended)
- **npm**: v9+ (included with Node.js)
- **Supabase Project**: Configured with the database tables and storage bucket listed below

---

## Installation Instructions

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd HIREHIVE-AI-BASED-JOBSEEKING-APPLICATION
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   Open `.env` and set your Supabase credentials (see the [Environment Variables](#environment-variable-configuration) section below).

4. **Start the development server**
   ```bash
   npm run dev
   ```
   Vite will start locally at `http://localhost:5173`.

---

## Environment Variable Configuration

Create a `.env` file in the project root based on [`.env.example`](.env.example). Never commit `.env` files containing secrets to version control.

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | **Yes** | Your Supabase project URL (e.g., `https://<project-ref>.supabase.co`). |
| `VITE_SUPABASE_KEY` | **Yes** | Your Supabase **public `anon`** key. **Never** use the `service_role` key in frontend code. |
| `VITE_AI_API_URL` | Optional (Recommended for production) | URL of a server-side proxy or Supabase Edge Function that invokes an LLM securely without exposing private keys to the browser. |
| `VITE_DEEPSEEK_API_KEY` | Optional (Local dev only) | DeepSeek API key for direct local development testing. Do not expose private AI keys in public production bundles. |

> **Note:** If neither `VITE_AI_API_URL` nor `VITE_DEEPSEEK_API_KEY` is configured, HireHive automatically runs its built-in deterministic skill-gap and candidate-fit analysis engine so all AI features remain functional offline or without paid API keys.

If required Supabase variables are missing, the application displays a clear configuration alert rather than crashing with an empty screen.

---

## Development & Build Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Starts the local Vite development server with HMR. |
| `npm run lint` | Runs ESLint across all JavaScript and JSX source files. |
| `npm run build` | Creates an optimised, code-split production bundle in `dist/`. |
| `npm run preview` | Serves the compiled `dist/` build locally to verify production output. |

---

## Supabase Configuration Requirements

### Required Database Tables

HireHive expects the following tables in the `public` schema:

1. **`Users`**: `id`, `email`, `password_hash`, `full_name`, `role` (`'jobseeker' | 'employer'`), `email_verified`, `is_logged_in`, `session_token`, `session_expires_at`, `last_login`, `last_device_info`, `created_at`, `updated_at`
2. **`Job_Seekers`**: `id`, `user_id` (FK -> `Users.id`), `full_name`, `email`, `phone_number`, `professional_bio`, `skills` (`text[]` or JSON/text), `languages` (`text[]` or JSON/text), `profile_photo`, `background_photo`, `cv_link`, `cover_link`
3. **`Work_Experience`**: `id`, `job_seeker_id` (FK -> `Job_Seekers.id`), `role`, `company`, `from`, `to`, `description`
4. **`Education`**: `id`, `job_seeker_id` (FK -> `Job_Seekers.id`), `title`, `university`, `from`, `to`, `description`
5. **`Employers`**: `EmployerID`, `User_id` (FK -> `Users.id`), `CompanyName`, `Industry`, `Location`, `Description`, `About_us`, `Website`, `Logo`, `Cover`, `created_at`, `updated_at`
6. **`Jobs`**: `JobID`, `EmployerID` (FK -> `Employers.EmployerID`), `Title`, `Description`, `Details`, `Requirements`, `SalaryRange`, `JobType`, `ExperienceLevel`, `EducationReq`, `ApplicationDeadline`, `PostedAt`, `Status` (`'Active' | 'Draft' | 'Ended'`)
7. **`Applications`**: `ApplicationID`, `Job_Seeker_id` (FK -> `Job_Seekers.id`), `Employer_id` (FK -> `Employers.EmployerID`), `Job_id` (FK -> `Jobs.JobID`), `Status` (`'Applied' | 'Short Listed' | 'Selected for Interview' | 'Rejected'`), `Applied_date`
8. **`Notifications`**: `NotificationID`, `Job_Seeker_id` (FK -> `Job_Seekers.id`), `Job_id`, `Employer_id`, `Title`, `Message`, `Viewed`, `Date`

### Storage Bucket
- Create a Supabase Storage bucket named **`Profile`** (with folders `Profile/`, `Cover/`, `CV/`, `CoverLetter/`) for user/company photos and applicant documents.

### Realtime
- Enable Supabase Realtime replication on the `Notifications` table so job seekers see live unread notification badge updates.

### Security & Row Level Security (RLS) Recommendation
- Because this codebase currently uses a custom `Users` table with client-side session tokens instead of Supabase Auth JWTs, standard `auth.uid()` RLS policies cannot authenticate against custom tokens directly.
- For hardened production deployments, migrate authentication to **Supabase Auth** (or issue signed custom JWTs via a Supabase Edge Function) and enforce strict per-user/per-employer **Row Level Security (RLS)** policies on all tables, especially `Users` (never expose `password_hash` or `session_token` via public `anon` read policies).
- Route AI requests through a **Supabase Edge Function** (`VITE_AI_API_URL`) so API keys are stored only as server-side secrets.

---

## Deployment Instructions

HireHive builds to a standard static Single Page Application (SPA) in `dist/` and can be deployed to Vercel, Netlify, Cloudflare Pages, or any static host:

1. Build the project:
   ```bash
   npm run build
   ```
2. Configure environment variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_KEY`, and optionally `VITE_AI_API_URL`) in your hosting provider's dashboard.
3. Configure SPA fallback rewrites so all client-side routes (`/jobs`, `/login`, `/job-management`, etc.) resolve to `/index.html`:
   - **Netlify**: Add `/* /index.html 200` to `public/_redirects`.
   - **Vercel**: Configure a catch-all rewrite to `/index.html` in `vercel.json`.
