# Frontend Architecture

The active React + TypeScript + Tailwind CSS frontend lives inside the repository's root `src/` directory so Vite serves it directly from port `3000`.

- `src/App.tsx`: Application routing, theme state, auth session context, and shell layout.
- `src/components/LandingPage.tsx`: Public landing page with live ML demo scanner and model evaluation summary.
- `src/components/LoginPage.tsx`: Authentication screen (Google Sign-In via Firebase Auth).
- `src/components/DashboardView.tsx`: Main workspace overview backed by live PostgreSQL analytics.
- `src/components/DetectWorkspace.tsx`: Full email/SMS detection workspace with word-level indicator attribution.
- `src/components/HistoryView.tsx`: Searchable, filterable detection history with CSV export and deletion.
- `src/components/AnalyticsView.tsx`: Recharts analytics dashboard and confusion matrix / ROC curve model evaluation.
- `src/components/SettingsView.tsx`: Profile management, theme toggle, notification preferences, and external Supabase/FastAPI integration guide.
