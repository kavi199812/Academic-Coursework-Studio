# Academic Coursework Studio

A multi-user, responsive SaaS web application built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **SQLite + Prisma**, and the **Anthropic Claude API** for drafting, refining, and exporting long-form university assignments (such as 6,000-word MBA / Bachelor's case studies).

## Features

- **Multi-User Auth & Strict Data Isolation**: Email/password registration and login (`bcryptjs` + HTTP-only JWT cookies), optional `INVITE_CODE` gating, and strict per-user ownership checks on every API route.
- **Encrypted API Key Management**: Users save their own `ANTHROPIC_API_KEY` encrypted with AES-256-GCM in SQLite, plus customizable System & Humanizer prompts. Admins can toggle access to a fallback `DEFAULT_ANTHROPIC_API_KEY` per user.
- **Multi-Project Dashboard & Templates**: Create projects from the built-in **Case Study Template (6,000 Words)** (9 pre-structured academic sections) or start from a **Blank Project**.
- **3-Pane Writing Workspace**:
  - **Left Sidebar**: Add, rename, reorder, and delete sections with live total & per-section word counts and auto-save.
  - **Center Editor**: Section instructions, Claude model selector, **Generate (Standard)** and **Generate & Auto-Humanize (2-Step)** controls, Markdown editor, and a floating **Refine / Humanize Selection** paragraph refiner.
  - **Right Sidebar (Context Vault)**: Persisted **Facts & Data** and **Academic References** boxes, plus **PDF/TXT upload** (`pdf-parse`) directly into Facts & Data.
- **2-Step Human-Cadence Generation Pipeline**: Pass 1 writes an analytical draft strictly grounded in your Facts & References; Pass 2 rewrites for varied sentence cadence/burstiness while stripping AI clichés and preserving 100% of facts and Harvard citations, streaming smoothly to the editor.
- **University-Formatted `.docx` Export**: A4 page size, 1-inch margins, Times New Roman 12pt, 1.5 line spacing, Cover Page, Table of Contents placeholder, ordered sections, and Reference List.

## Local Development

```bash
npm install
cp .env.example .env
npx prisma db push
npm run db:seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deploying to Hostinger hPanel via Git

1. Connect this Git repository in Hostinger hPanel (**Websites → Node.js Web Apps** or **Git**).
2. Set Environment Variables in hPanel (do **not** commit `.env` to Git):
   - `DATABASE_URL="file:/home/<your-username>/data/studio.db"` *(keep the SQLite file outside the repo folder so redeploys never overwrite user data)*
   - `JWT_SECRET="<random-64-char-string>"`
   - `ENCRYPTION_SECRET="<random-64-char-string>"`
   - `INVITE_CODE="<optional-code>"`
   - `DEFAULT_ANTHROPIC_API_KEY="<optional-fallback-key>"`
3. Build command:
   ```bash
   npm install && npx prisma generate && npx prisma db push && npm run build
   ```
4. Start command:
   ```bash
   npm run start
   ```
