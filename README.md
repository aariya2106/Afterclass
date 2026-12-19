# AfterClass

**A connected study workspace designed to help students organize their academic lives.**

AfterClass brings study planning, subject organization, progress tracking, and AI-powered study assistance together in one application.

## Features

- **Authentication:** User registration and login.
- **Personalized onboarding:** Set up your education level, study goals, and subjects.
- **Dashboard:** Access your study workspace and important information.
- **Subject management:** Organize subjects and track your confidence in each one.
- **Study materials:** Organize and manage learning resources.
- **Study timer:** Run focused study sessions and breaks.
- **Task management:** Create study tasks, set deadlines, and track completion.
- **Calendar:** View and organize your academic schedule.
- **Progress tracking:** Monitor study activity and completed sessions.
- **AI Study Helper:** Get AI-powered study assistance using Google's Gemini API.
- **Settings:** Manage application preferences.

## Tech Stack

| Technology | Purpose |
|---|---|
| Next.js | Application framework |
| React | User interface |
| TypeScript | Type-safe development |
| Tailwind CSS | Styling |
| Supabase | Authentication, database, and backend services |
| Google Gemini API | AI-powered study assistance |

## Getting Started

### Prerequisites

- Node.js and npm
- A Supabase project
- A Google Gemini API key for AI functionality

### 1. Clone the repository

```bash
git clone https://github.com/aariya2106/Afterclass.git
cd Afterclass
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env.local` file in the project root.

Add your Supabase project URL and publishable key:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
```

Add the Gemini API key using the environment variable name configured in `src/lib/ai/gemini.ts`.

Never commit `.env.local` or expose API keys.

### 4. Set up the database

Apply the Supabase migrations using the Supabase CLI:

```bash
npx supabase db push --remote
```

Make sure your Supabase project is linked and configured before running this command.

### 5. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```text
AfterClass/
├── src/
│   ├── app/              # Application pages and routes
│   ├── components/       # Reusable UI components
│   └── lib/              # Supabase, AI, and utility logic
├── supabase/
│   └── migrations/       # Database migrations
├── public/               # Static assets
├── package.json
└── README.md
```

## Development

Run the TypeScript compiler to check for type errors:

```bash
npx tsc --noEmit
```

Build the application:

```bash
npm run build
```

## Project Status

AfterClass is an actively developed student project. Features and functionality may evolve as development continues.

## Author

Developed as an independent project exploring full-stack application development, database integration, and AI-powered learning tools.