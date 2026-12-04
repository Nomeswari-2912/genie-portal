# Genie Portal

The application source is separated into frontend and backend folders. The root
package manifest manages the shared Node.js dependencies and project commands.

## Project layout

- `frontend/` contains the React/Vite application, styles, HTML entry point, and
  public assets.
- `backend/` contains the Express API server and Sarvam AI integrations.
- `.env` stays at the repository root for local server configuration.

## Run locally

From the repository root, install dependencies once:

```sh
npm install
```

Start the full app on port 5173:

```sh
npm run dev
```

The Express server serves both the API and the Vite frontend through the same
port. In VS Code, **Ctrl+Shift+B** runs the same command. Do not use Live Server
to start the app; it serves static files and cannot run the API.

## Build

Build the frontend into `frontend/dist`:

```sh
npm run build
```

Set `SARVAM_API_KEY` in the root `.env` file to enable AI-backed features. Do not
commit `.env`.

## Genie Bot AI providers

Genie Bot now selects its provider on the backend with `GENIE_AI_PROVIDER` and
defaults to local Ollama (`ollama`). Install Ollama and pull the configured
models before using the bot:

```sh
ollama pull qwen3:8b
ollama pull qwen3-vl:8b
```

Genie Bot does not automatically fall back to a paid provider if Ollama is
unavailable. External providers are disabled unless
`GENIE_EXTERNAL_AI_ENABLED=true` is explicitly set. Select `deepseek`,
`moonshot`, or `sarvam` in the backend `.env` and configure that provider's
server-side key before enabling it. Never put provider keys in frontend
configuration.

The in-memory answer cache is limited to short, stateless, text-only questions
that do not appear personal; conversations and screenshots are not cached.
Cached answers expire after `GENIE_CHAT_CACHE_TTL_SECONDS` and are lost when
the server restarts. Prompt text is not written to usage logs. Token counts are
recorded when the provider returns them; cost estimates remain unavailable
unless the selected provider's current input/output rates and currency are
configured. Local inference cost is not reported as zero because electricity
and hardware costs are not measured.

The repository does not currently contain authenticated student identities,
course enrollments, course materials, a RAG pipeline, or an admin role. These
provider settings therefore do not enforce course-scoped answers and are not an
admin UI. The provider selector is backend environment configuration, and the
usage counters are process-local; persistent admin reporting requires the
missing authentication/authorization layer.

## Usage Report

Open **Usage Report** in the sidebar for login activity, learning-area activity,
plan data when present, and measured time by portal section. Date frequency,
custom ranges, student/course/plan/status filters, drill-down tables, and CSV,
Excel-compatible XML, and print-to-PDF exports use the same shared aggregation
model for DynamoDB and the browser's offline records.

The current app has no registration/authentication, subscription, or course
enrollment system. Student totals therefore represent stored user IDs, learning
area counts are inferred from practice/class/interview activity rather than
formal enrollments, and missing plans are reported as unknown. Visible section
time is collected from this release onward; past duration cannot be recovered.
Like the rest of the app, the report is not admin-gated until role-based access
is implemented.

## Smart Interview Tools question bank

The **Interview Question Bank** card in Smart Interview Tools opens the
question-management workflow. Start DynamoDB locally and initialize its tables
before using it:

```sh
npm run db:start
npm run db:init
```

Set a long, unique `QUESTION_BANK_ADMIN_TOKEN` in the backend `.env` file. The
manager asks for this bearer token and keeps it in browser session storage only.
This is a shared-secret gate, not user authentication or role-based access;
deploy only behind HTTPS and do not expose the token to students. The repository
does not yet have student accounts or admin roles.

Claude generation is optional. Configure both `ANTHROPIC_API_KEY` and
`ANTHROPIC_MODEL` on the backend to enable it. Claude is called only after an
administrator explicitly submits a batch generation request; generation returns
an editable preview and does not save automatically. Without Claude configured,
administrators can create questions manually or import a JSON export. Imported
and generated questions start as drafts; only approved and published questions
are available in Genie Bot.

Genie Bot's **Interview Practice** tab includes a curated multilingual bank in
`shared/interviewQuestionBank.json` (English, Hindi, and Telugu; eight questions
per general category and ten technical questions) as well as approved,
published administrator questions. The curated bank supports category,
difficulty, skill, and language filters and avoids repeats in a practice
session. Submitted answers are evaluated by the configured Genie AI provider,
analyzed for speech clarity, and saved for Interview Replay; per-question scores
feed the Progress Dashboard and Usage Report.

Practice session state, transcripts, and scores use the existing database API
with browser storage as a fallback. The portal still uses the placeholder
`default-user` identity and has no authenticated student identity or enrollment
API, so practice history is not isolated by authenticated student and
course-tagged questions remain withheld. Do not enter personal or confidential
information. Company-based entries are practice questions and are not
represented as verified or actual company interview questions.

## AI Safety & Guardrails

Open **AI Safety & Guardrails** from the sidebar to review live request counts,
privacy warnings, restricted-topic blocks, and recent safety events. The monitor
stores aggregate counts and event metadata only; it does not retain request
text, and its in-memory counters reset when the server restarts. Select a metric
to filter recent activity, or use **Refresh** to fetch the latest snapshot. This
read-only page is visible to anyone who can access the app; the project does not
currently have administrator accounts or role-based access.
