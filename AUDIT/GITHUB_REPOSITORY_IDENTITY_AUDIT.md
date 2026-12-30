# EchoRoom — GitHub Repository Identity Audit

**Date:** 2026-12-30  
**Repository:** https://github.com/pratyushwakde24-source/Echoroom  
**Production URL:** https://echoroom-dzb4.onrender.com

## 1. Root Cause of `"Generated from google-gemini/aistudio-repository-template"`
Verified directly via the public GitHub REST API (`GET https://api.github.com/repos/pratyushwakde24-source/Echoroom`):

```json
{
  "full_name": "pratyushwakde24-source/Echoroom",
  "description": "echoroom",
  "homepage": "",
  "is_template": false,
  "template_repository": {
    "full_name": "google-gemini/aistudio-repository-template"
  }
}
```

The banner comes from GitHub's **server-side `template_repository` metadata relationship**, set automatically when the repository was originally created from Google AI Studio's GitHub template. It does **not** come from `README.md`, `package.json`, `metadata.json`, or Git commit history.

## 2. Can It Be Removed Through Supported GitHub Settings or APIs?
**No.** GitHub does not provide any repository setting, REST API endpoint, or GraphQL mutation to remove or detach `template_repository` on an existing repository.
- Editing `README.md` or `package.json` will **not** remove GitHub's banner.
- Rewriting Git history or force-pushing will **not** remove GitHub's banner.
- **No repository was deleted, recreated, or force-pushed.** All commit history, issues, and the live Render auto-deploy integration remain intact.

## 3. Repository Files Cleaned Up
1. **`package.json`:** Renamed `"name": "react-example"` → `"echoroom"`, bumped `"version": "1.0.0"`, and added a clear EchoRoom `"description"`.
2. **`metadata.json`:** Removed obsolete AI Studio template metadata file (`requestFramePermissions`, `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API`); confirmed zero references across `src/`, `server.ts`, `vite.config.ts`, and `package.json`.
3. **`README.md`:** Rewrote into an accurate, professional standalone **EchoRoom — Real-Time AI Speaking Academy** README documenting the live URL, Phase 19/20 AI Speaking Intelligence, PostgreSQL/Neon, Gemini, Agora RTC, environment variables (zero secrets), and honest limitations.

## 4. Recommended Next Actions
### Optional: Polish GitHub About Sidebar (No Risk)
In GitHub → **About** (gear icon on the right sidebar of the repo page):
- **Description:** `EchoRoom — Real-Time AI Speaking Academy with live fluency intelligence, adaptive coaching, pronunciation lab, and Agora speaking clubs.`
- **Website:** `https://echoroom-dzb4.onrender.com`
- **Topics:** `ai`, `edtech`, `gemini`, `agora`, `react`, `typescript`, `postgresql`, `speaking`

### Optional: Only If You Strictly Must Remove the `"Generated from"` Banner
Because GitHub ties `template_repository` permanently to the existing repo ID, removing the banner requires creating a **brand-new empty GitHub repository** (not from a template):
1. Create a new empty repository on GitHub (e.g., `echoroom-app`).
2. Push your existing local `main` branch (`git push <new-url> main`) — this preserves 100% of commit history with no `template_repository` link.
3. Update Render's connected GitHub repository in Render Settings to point to the new repo (do **not** touch Neon `DATABASE_URL` or env vars).
4. **Consequences:** Old repo URL/stars/issues stay on the old repository unless archived or renamed; Render webhook must be re-linked.

**Do not do this unless removing the GitHub banner is worth updating the repo URL and Render link.**
