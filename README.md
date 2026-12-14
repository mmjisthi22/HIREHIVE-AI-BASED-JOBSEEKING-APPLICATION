# HireHive — AI-Based Job-Seeking & Recruitment Platform

HireHive is a full-stack **React 19 + Vite 7 + Tailwind CSS v4 + Appwrite** job-seeking and recruitment platform connecting job seekers, employers, and administrators with real-time workflows and server-side AI career intelligence.

---

## Main Features

### Candidate / Job Seeker Module
- **Candidate Dashboard (`/dashboard`)**: Profile completion score with actionable checklist, active applications & advancing pipeline KPIs, explainable AI recommended jobs, Appwrite-synced saved jobs, priority skills to learn, and live activity feed.
- **Rich Profile & Secure Resume Manager (`/custom-profile`, `/jobseeker-profile`)**: Technical skills, soft skills, certifications, featured projects portfolio, work experience, education, languages, portfolio/GitHub/LinkedIn links, preferred role/location, and private Appwrite Storage CV/Cover Letter uploads (`Role.users()` read scope) with upload progress bar, replacement (deletes old file), download, and deletion.
- **3-Column Master-Detail Job Explorer (`/` & `/jobs`)**: Debounced search, location lookup, search history, filters (Show By, Job Category, Location, Salary, Job Type, Experience, Work Type, Company), sorting, pagination, Appwrite-synced Saved Jobs (`saved_jobs`), and inline one-click applications with duplicate protection.
- **Full Application Tracking (`/my-applications`)**: 7-stage lifecycle (`Applied`, `Under Review`, `Short Listed`, `Selected for Interview`, `Offered`, `Rejected`, `Withdrawn`), expandable status history timeline with timestamps, interview schedules, and live **Appwrite Realtime** updates.
- **4-Tab AI Career Studio (`/ai-tools`)** powered by the deployed `ai-career-analyzer` Appwrite Cloud Function:
  - **AI Skill Gap Analyzer**: Matched skills, transferable partial skills, missing gaps, transparent weighted score breakdown (`Skills /50`, `Experience /25`, `Profile & Education /15`, `Preferences /10`), learning priorities, curated resources, and suggested portfolio projects.
  - **AI Job Recommendations**: Explains how every recommended job's match score is calculated.
  - **AI Resume Analyzer**: Upload `.pdf`/`.txt` or paste resume content to extract skills, check ATS section completeness & formatting/readability issues, and compare against any active job without fabricating qualifications.
  - **AI Career Assistant**: Multi-turn interactive career coach with conversation history and live profile/job context.

### Employer / Recruiter Module
- **Employer Dashboard & Analytics (`/analytics`)**: Active/total postings, pending reviews, interview pipeline, conversion rate, recent applicants feed, Chart.js Doughnut & Bar analytics, and live Appwrite Realtime updates.
- **Company Profile Management (`/employer-profile`, `/custom-profile-employee`)**: Logo, cover banner, industry, location, website, and About Us details.
- **Job Management (`/job-management`)**: Full CRUD with category, job type, work type (`On-site`/`Remote`/`Hybrid`), preferred skills, benefits, salary sliders, deadline validation, publish/draft/end states, and sanitized rich-text editor.
- **Applicants Management (`/applicants-management`)**: Live Realtime applicant updates, skills & experience filtering, full 7-stage status selector, persistent **private recruiter notes**, **interview date & candidate instructions**, and explainable AI Candidate Fit scoring.
- **Employer Notifications (`/notifications`)**: Real-time unread badges and alerts whenever candidates apply.

### Administrator Module
- **Server-Verified Admin Console (`/admin`)**: Protected by both frontend RBAC (`ProtectedRoute`) and **strict server-side identity verification** inside `application-notifier`'s `/admin` route (checks `x-appwrite-user-id` against Appwrite Users API for the `admin` label or `prefs.role === 'admin'`).
- Platform KPIs, user search & suspend/reactivate moderation, job moderation (Active/Draft/Ended/Delete), companies & application overview, and one-click maintenance cleanup.

### Authentication & Security
- Full **Appwrite Account** authentication: Sign Up (Job Seeker / Employer), Sign In, Sign Out, Email Verification (`/verify-email`), Forgot Password & Password Reset (`/reset-password`), Change Password, and Active Devices / Session Revocation (`/profile`).
- HTML XSS sanitization (`sanitizeHtml`), strict URL validation (`safeExternalUrl`), private Storage permissions for resumes (`Role.users()`), server-side rate limiting in `ai-career-analyzer`, and zero secret keys in browser bundles.

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19 + Vite 7 + React Router DOM 7 (lazy code splitting) |
| Styling & Charts | Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React, Chart.js 4 |
| Backend | Appwrite Web SDK (`appwrite` v30) — Account, TablesDB, Storage, Realtime, Functions |
| Serverless Functions | Appwrite Cloud Functions (`node-22`): `ai-career-analyzer`, `application-notifier` |
| AI Provider | Server-side DeepSeek Chat API (via optional Appwrite Function env var `DEEPSEEK_API_KEY`) + deterministic explainable fallback engine |
| Testing & Linting | Vitest 3, ESLint 9 (`@eslint/js`, `react-hooks`, `react-refresh`) |

---

## Prerequisites & Installation

- **Node.js**: v18.18+ (v20 LTS or newer recommended)
- **npm**: v9+
- **Appwrite Project**: Cloud (`https://nyc.cloud.appwrite.io/v1`, Project ID `6b1ecbf7001a741f16e2`) or self-hosted Appwrite 1.8+

```bash
git clone <repository-url>
cd HIREHIVE-AI-BASED-JOBSEEKING-APPLICATION
npm install
cp .env.example .env
```

Configure `.env`:
```env
VITE_APPWRITE_ENDPOINT=https://nyc.cloud.appwrite.io/v1
VITE_APPWRITE_PROJECT_ID=6b1ecbf7001a741f16e2
VITE_APPWRITE_DATABASE_ID=6b1ff715000da7e5a6c0
VITE_APPWRITE_BUCKET_ID=profile_files
```

Start local development:
```bash
npm run dev
```

---

## Appwrite Backend Setup & Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Starts Vite dev server at `http://localhost:5173`. |
| `npm run test` | Runs automated Vitest unit, security, AI, and mapper test suites. |
| `npm run lint` | Runs ESLint across `src/`, `scripts/`, and `functions/`. |
| `npm run build` | Builds optimized production bundle in `dist/`. |
| `npm run appwrite:setup` | Idempotently provisions all 8 tables, columns, indexes, and storage bucket (`APPWRITE_API_KEY` required). |
| `npm run appwrite:seed` | Runs `appwrite:setup` plus sample employers and active jobs. |
| `npm run appwrite:functions` | Packages and deploys `ai-career-analyzer` and `application-notifier` (`node-22`). |

### Database Schema (`HIREHIVE`, 8 TablesDB Tables)
1. **`job_seekers`**: Core profile, `skills[]`, `soft_skills[]`, `certifications[]`, `languages[]`, `projects_json`, `portfolio_url`, `github_url`, `linkedin_url`, `preferred_role`, `preferred_location`, `cv_link`, `cv_file_id`, `cover_link`, `cover_file_id`.
2. **`work_experience`**: `job_seeker_id`, `role`, `company`, `from`, `to`, `description`.
3. **`education`**: `job_seeker_id`, `title`, `university`, `from`, `to`, `description`.
4. **`employers`**: `user_id` *(unique)*, `company_name`, `industry`, `location`, `description`, `about_us`, `website`, `logo`, `cover`.
5. **`jobs`**: `employer_id`, `title`, `description`, `details`, `responsibilities`, `requirements`, `preferred_skills`, `benefits`, `category`, `salary_range`, `job_type`, `work_type`, `experience_level`, `education_req`, `application_deadline`, `posted_at`, `status`.
6. **`applications`**: `job_seeker_id`, `employer_id`, `job_id`, `status`, `applied_date`, `status_history_json`, `recruiter_notes`, `interview_date`, `interview_notes`.
7. **`notifications`**: `job_seeker_id`, `job_id`, `employer_id`, `recipient_user_id`, `recipient_role`, `action_url`, `title`, `message`, `viewed`, `date`.
8. **`saved_jobs`**: `user_id`, `job_id`, `saved_at` (per-user row permissions).

### Storage Bucket (`profile_files`)
- Allowed formats: `jpg`, `jpeg`, `png`, `webp`, `pdf`, `doc`, `docx` (max 10 MB).
- Public profile images (`Profile/`, `Cover/`) use `read("any")`; private resumes (`CV/`, `CoverLetter/`) use `read("users")` so unauthenticated guests cannot access candidate documents.

### Configuring an Administrator Account
To protect against client-side privilege escalation, admin access cannot be chosen at sign-up:
1. Open **Appwrite Console -> Auth -> Users** and select the user account you want to promote.
2. Under **Labels**, add the label **`admin`** and save.
3. Sign in on HireHive — the user is routed to `/admin`, and every `/admin` request is verified server-side by the `application-notifier` Appwrite Function.

### Optional LLM Provider Setup (Server-Side Only)
To enhance the built-in explainable AI engine with DeepSeek LLM responses without exposing any API key to the browser:
1. Open **Appwrite Console -> Functions -> `ai-career-analyzer` -> Settings -> Environment Variables**.
2. Add `DEEPSEEK_API_KEY` (mark as **Secret**) and redeploy.

### Browser Platform & Deployment
1. Add **`localhost`** (and your production hostname) under **Appwrite Console -> Overview -> Platforms -> Add Platform -> Web App**.
2. Deploy `dist/` to Appwrite Sites, Vercel, Netlify, or Cloudflare Pages with SPA fallback rewrites (`/* -> /index.html`).
