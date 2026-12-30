# Liread Development & Interaction Rules

## Teaching & Learning Protocol
Whenever solving a problem, adding a feature, or fixing a bug:

1. **Code Quality**: Always ensure zero-error builds (`tsc -b && vite build`) and follow clean, production-grade coding standards.

## Response Style
1. **Plain-Language Summaries**: After finishing a task, summarize what was done in short, easy-to-read paragraphs or bullet points focused on the outcome and user-facing changes.
2. **Skip Low-Level Code Details**: Do NOT include raw CSS/Tailwind class names, hex color lists, CSS variable names, diff line counts (e.g., `+141 / -141`), long file-by-file breakdowns, or internal implementation dumps unless the user explicitly asks for them.
3. **Keep Verification Brief**: Briefly confirm that the build passed and the change was committed/pushed (with just the short commit hash when applicable) without pasting verbose command logs.

## Security & Confidentiality Rules (Strictly Enforced)
1. **NEVER Stage or Push Environment Files**: Under no circumstances should any agent stage, commit, or push `.env`, `.env.example`, `.env.local`, or any file matching `*.env*`.
2. **Zero Hardcoded Secrets**: Never hardcode confidential chat IDs, personal user IDs, channel IDs, API tokens, service role keys, or database passwords in source code or template files.
3. **Vercel & Production Credentials**: Vercel does NOT require or read `.env` from Git. All environment variables must be configured securely through the Vercel Project Dashboard (`Settings -> Environment Variables`) and uncommitted local `.env`.
4. **Pre-commit Audit**: Always verify `git status` and staged diffs before committing to guarantee no confidential data, environment variables, or unintended files are tracked.

## Git Workflow Rules
1. **Auto-Commit & Push by Default**: After completing and verifying a task (including a passing `tsc -b && vite build` for code changes), automatically stage the intended changes, commit with a concise conventional commit message, and push to the active tracking branch (e.g., `origin/main`).
2. **Explicit Opt-Out Only**: Skip committing or pushing only when the user explicitly instructs you not to (or when a pre-commit check, build, or security audit fails).
3. **Audit Before Every Commit**: Always perform the Pre-commit Audit (`git status` and staged diff check) prior to committing so no environment files, secrets, or unintended files are ever pushed.
