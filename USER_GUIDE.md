# Academic Coursework Studio — User Guide

Welcome to **Academic Coursework Studio**, a multi-user writing workspace designed to help university students structure, research, draft, refine, and export long-form academic assignments (such as 6,000-word MBA / Honours case studies) using the Anthropic Claude API.

---

## 1. Getting Started & Account Setup

### Creating an Account
1. Open the application and click **Create Account** (`/register`).
2. Enter your **Full Name** (this name is automatically printed on your exported Word `.docx` Cover Page), **Email Address**, and a **Password** (minimum 8 characters).
3. If your administrator enabled `INVITE_CODE`, enter the invite code provided to you.
4. Click **Create Account** — you will be signed in and taken straight to your **My Projects** dashboard.

> **Admin Note:** The very first user who registers on a fresh installation is automatically granted **Admin** privileges (`isAdmin = true`).

---

## 2. Configuring Your Anthropic API Key & Prompts

Before generating text with Claude, configure your API key:

1. Click **Settings** in the top-right corner of the Dashboard or Workspace.
2. Under **API Key & Profile**:
   - Paste your personal Anthropic API key (`sk-ant-...`).
   - Click **Save Settings**. Your key is encrypted with **AES-256-GCM** before being stored in the database and is never exposed back in plaintext.
   - *(Optional)* If your administrator has enabled the shared fallback key (`DEFAULT_ANTHROPIC_API_KEY`) for your account, you will see **Permitted** under *Shared Fallback API Key Status* and can generate without entering a personal key.
3. Under **System Prompts**:
   - **Pass 1 (Analytical Drafting Prompt):** Controls how Claude writes your academic draft using your Facts & References.
   - **Pass 2 (Human-Cadence & Burstiness Prompt):** Controls how Claude rewrites the draft to vary sentence lengths, remove repetitive AI clichés, and preserve all figures and Harvard citations.
   - Click **Reset Default** at any time to restore the built-in academic prompts.

### Admin Access Tab *(Admins Only)*
- Admins see an **Admin Access** tab listing all registered users.
- Toggle **Allow Default Key** (`Enabled` / `Disabled`) per user to control who can fall back to the server's `DEFAULT_ANTHROPIC_API_KEY`.

---

## 3. Creating & Managing Projects

From the **My Projects** dashboard (`/dashboard`):

1. Click **New Project**.
2. Fill in:
   - **Assignment / Case Study Title** (e.g., *Strategic Management Analysis of Tesco PLC*)
   - **Module Code** (e.g., `MBA7042`)
   - **Overall Target Word Count** (default: `6,000` words)
3. Choose a **Structure Template**:
   - **Case Study Template (6,000 Words):** Pre-creates 9 structured academic sections:
     1. Executive Summary *(350 words)*
     2. Introduction & Case Context *(500 words)*
     3. Organizational Profile *(600 words)*
     4. Assessment of Current Management Practices - Balanced Scorecard *(1,300 words)*
     5. Interaction of Functions - McKinsey 7S Framework *(1,100 words)*
     6. Problem Analysis - SWOT, PESTLE & Porter's Five Forces *(1,200 words)*
     7. Proposed Solutions & Implementation Plan *(700 words)*
     8. Conclusion *(300 words)*
     9. Harvard Reference List *(Reference tracker)*
   - **Blank Project:** Starts with *Introduction* and *Harvard Reference List* so you can build any custom outline.
4. Click **Create & Open Workspace**.

From the dashboard cards you can also check overall word-count progress, **Export `.docx`** directly, or **Delete** a project.

---

## 4. Using the 3-Pane Writing Workspace

On desktop, all three panes appear side-by-side. On mobile or tablet screens, use the top tabs (**Sections** | **Editor** | **Facts & Refs**) to switch between panes.

### Left Sidebar — Section & Word Count Manager
- **Total Word Count Progress Bar:** Tracks total written words across all body sections (excluding the Reference List) against your overall project target.
- **Section List:** Click any section to open it in the editor. Each item displays its current word count vs. target word count.
- **Manage Sections:** Hover over a section to:
  - Move **Up / Down** to reorder sections
  - Click the **Pencil** icon to rename inline
  - Click the **Trash** icon to delete a section
- **+ Add Section:** Add new custom sections at the bottom of the sidebar.

### Right Sidebar — Context, Data & Reference Vault
Keep your assignment strictly grounded by filling out this pane **before** generating:

1. **Facts & Data Vault:**
   - Paste verified company financials, dates, operational figures, and case study facts.
   - **Upload PDF / TXT:** Click **Upload PDF/TXT** to upload a case brief or report (up to 10 MB). The backend extracts the text and appends it directly into your Facts & Data vault.
2. **Academic References:**
   - Paste your verified Harvard-style references (one per line).
   - Claude is instructed to cite **only** sources present in this box using Harvard in-text citations `(Author, Year)`.
   - Click **Sync to List** to copy all references from the vault directly into your project's *Harvard Reference List* section.

*(Both boxes auto-save automatically to the database.)*

### Center Pane — Editor & 2-Step AI Generation
1. **Section Header:** Edit the **Section Title**, **Target Word Count**, and **Section-Specific Instructions** (all auto-saved).
2. **Select a Claude Model:**
   - `claude-3-5-sonnet-latest` — Balanced academic synthesis
   - `claude-3-7-sonnet-latest` — Deep reasoning & complex framework analysis
   - `claude-3-5-haiku-latest` — Fast, cost-efficient drafting & quick edits
3. **Choose a Generation Mode:**
   - **Generate (Standard):** Runs a single analytical drafting pass streamed directly into the editor.
   - **Generate & Auto-Humanize (2-Step):**
     - *Pass 1:* Drafts a rigorous postgraduate section grounded strictly in your Facts & Data and Academic References.
     - *Pass 2:* Automatically rewrites the Pass 1 draft to vary sentence lengths (burstiness), strip overused AI clichés (*"delve"*, *"pivotal"*, *"tapestry"*, *"testament"*, *"underscores"*, *"crucial"*, *"ever-evolving landscape"*, *"in conclusion"*, and paragraph-opening *"Moreover"* / *"Furthermore"*), and preserve 100% of factual numbers and Harvard citations. The final prose streams smoothly into your editor and auto-saves.
   - Click **Stop** at any time to cancel a running generation.
4. **Write / Preview Mode:** Toggle between Markdown editing (**Write**) and formatted academic reading (**Preview**).

### Paragraph-Level Refiner
To polish a specific paragraph without regenerating the whole section:
1. Switch to **Write** mode and **highlight/select** any sentence or paragraph (15+ characters) inside the editor.
2. A floating dark action bar appears above the editor showing the selected word count.
3. Click **Refine / Humanize Selection**.
4. Claude rewrites only that highlighted excerpt to improve cadence while keeping every number, date, and citation intact, then automatically replaces it and saves.

---

## 5. Exporting a University-Formatted Word Document (`.docx`)

1. Click **Export Full Report (.docx)** in the top-right header of the workspace.
2. Your browser downloads a formatted `.docx` file adhering to standard university guidelines:
   - **Page Size:** A4
   - **Margins:** 1 inch on all sides (Top, Bottom, Left, Right)
   - **Typography:** Times New Roman, 12pt body text, 1.5 line spacing
   - **Structure:**
     - Clean **Cover Page** (Module Code, Project Title, Student Name, Submission Date, Body Word Count)
     - **Table of Contents** page
     - All body sections in order with numbered headings (`Heading 1` / `Heading 2` / `Heading 3`)
     - **Harvard Reference List** on a new page at the end with hanging indents
     - Page numbers (`Page X of Y`) in the footer

> **Tip for Microsoft Word:** When you first open the exported `.docx`, right-click the **Table of Contents** and click **Update Field → Update entire table** to populate exact page numbers.

---

## 6. Recommended Workflow for a 6,000-Word Case Study

1. **Populate the Vault first:** Upload your case study PDF/TXT into *Facts & Data* and paste 15–25 verified Harvard references into *Academic References*.
2. **Draft section by section:** Start with *Organizational Profile* and the analytical framework sections (*Balanced Scorecard*, *McKinsey 7S*, *SWOT/PESTLE/Porter's*), then write *Proposed Solutions*, *Introduction*, *Conclusion*, and *Executive Summary* last.
3. **Review & Refine:** Read each section critically, verify every figure and citation against your sources, and use **Refine / Humanize Selection** on any paragraph that feels stiff or uniform.
4. **Sync & Export:** Click **Sync to List** in the References vault, then click **Export Full Report (.docx)** and do a final proofread in Microsoft Word.

---

## 7. Troubleshooting

| Issue | Solution |
|---|---|
| *"No Anthropic API key configured"* | Open **Settings → API Key & Profile** and save your `sk-ant-...` key (or ask your admin to enable the fallback key). |
| PDF upload says no text extracted | The PDF may be a scanned image without selectable text. Run OCR on the PDF or copy/paste the text into a `.txt` file and upload that. |
| Generation stops or times out | Try drafting shorter sections (e.g., 800–1,300 words per section) or switch to `claude-3-5-haiku-latest` for faster streaming on shared hosting. |
| Table of Contents has no page numbers in Word | Right-click the TOC in Microsoft Word and choose **Update Field**. |
