# EchoRoom — Phase 15.1 Email Verification Report

- **Provider configuration:** `EMAIL_API_KEY` is NOT set locally.
- **Verified in automated tests (`tests/auth-rbac.test.ts`):**
  - Token hashing (SHA-256 stored, raw token never persisted).
  - One-time email verification token (`200` first use, `400` replay).
  - Anti-enumeration forgot-password (`200` generic response for unknown email).
  - Password reset revokes all active sessions (`401` on old cookie).
  - Honest provider response (`delivered: false, provider: 'none'`).
- **Actual Resend inbox delivery:** **NOT VERIFIED** (no `EMAIL_API_KEY` configured).
