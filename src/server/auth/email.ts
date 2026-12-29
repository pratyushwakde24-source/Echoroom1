export interface EmailSendResult {
  delivered: boolean;
  provider: 'resend' | 'none';
  message: string;
}

export function isEmailConfigured(): boolean {
  return (
    process.env.EMAIL_PROVIDER === 'resend' &&
    Boolean(process.env.EMAIL_API_KEY?.trim()) &&
    Boolean(process.env.EMAIL_FROM?.trim())
  );
}

/**
 * Honest email delivery abstraction.
 * Never claims an email was sent when no real provider is configured.
 */
export async function sendAuthEmail(params: {
  to: string;
  subject: string;
  html: string;
}): Promise<EmailSendResult> {
  if (!isEmailConfigured()) {
    return {
      delivered: false,
      provider: 'none',
      message: 'Production email provider is not configured (set EMAIL_PROVIDER=resend, EMAIL_API_KEY, EMAIL_FROM).',
    };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.EMAIL_API_KEY!.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM!.trim(),
        to: params.to,
        subject: params.subject,
        html: params.html,
      }),
    });
    if (!res.ok) {
      return {
        delivered: false,
        provider: 'resend',
        message: `Email provider returned HTTP ${res.status}`,
      };
    }
    return {
      delivered: true,
      provider: 'resend',
      message: 'Email delivered via Resend.',
    };
  } catch {
    return {
      delivered: false,
      provider: 'resend',
      message: 'Email provider network failure.',
    };
  }
}
