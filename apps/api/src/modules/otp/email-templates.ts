import { OtpPurpose } from '@prisma/client';

export interface OtpEmailContent {
  subject: string;
  html: string;
  text: string;
}

interface PurposeTemplateCopy {
  subject: string;
  heading: string;
  intro: string;
  ignoreNote: string;
}

const PURPOSE_COPY: Record<OtpPurpose, PurposeTemplateCopy> = {
  [OtpPurpose.REGISTER]: {
    subject: 'Verify your Top One Properties registration',
    heading: 'Confirm Your Account',
    intro:
      'Thank you for registering with Top One Properties. Enter the 6-digit verification code below to complete your account setup.',
    ignoreNote:
      'If you did not try to create an account on Top One Properties, you can safely ignore this email.',
  },
  [OtpPurpose.LOGIN]: {
    subject: 'Your Top One Properties sign-in verification code',
    heading: 'Sign-In Verification Code',
    intro:
      'Use the 6-digit one-time password below to complete your sign-in to Top One Properties.',
    ignoreNote:
      'If you did not attempt to sign in, someone may be trying to access your account. Change your password immediately and review your active sessions.',
  },
  [OtpPurpose.RESET_PASSWORD]: {
    subject: 'Reset your Top One Properties password',
    heading: 'Password Reset Verification',
    intro:
      'We received a request to reset the password for your Top One Properties account. Use the verification code below to set a new password.',
    ignoreNote:
      'If you did not request a password reset, you can safely ignore this email—your existing password remains unchanged.',
  },
  [OtpPurpose.VERIFY_CONTACT]: {
    subject: 'Verify your new email address — Top One Properties',
    heading: 'Verify Email Address Change',
    intro:
      'Enter the 6-digit verification code below to confirm updating the email address on your Top One Properties account.',
    ignoreNote:
      'If you did not request a contact detail change, please sign in and change your password immediately.',
  },
};

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function sanitizeHttpUrl(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().replace(/\/+$/, '');
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Builds branded HTML and plain-text OTP verification email content for
 * every supported authentication and account-verification purpose.
 */
export function buildOtpEmailContent(params: {
  purpose: OtpPurpose;
  code: string;
  expiresInMinutes: number;
  appUrl?: string;
}): OtpEmailContent {
  const copy = PURPOSE_COPY[params.purpose];
  const safeCode = escapeHtml(params.code);
  const expiresLabel =
    params.expiresInMinutes === 1
      ? '1 minute'
      : `${params.expiresInMinutes} minutes`;
  const cleanAppUrl = sanitizeHttpUrl(params.appUrl);

  const websiteLineHtml = cleanAppUrl
    ? `<p style="margin:8px 0 0;font-size:12px;color:#9CA3AF;">Website: <a href="${escapeHtml(cleanAppUrl)}" style="color:#E8C477;text-decoration:none;">${escapeHtml(cleanAppUrl)}</a></p>`
    : '';

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>${escapeHtml(copy.subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F5F5F4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#252525;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F5F5F4;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid #E5E7EB;border-radius:8px;overflow:hidden;">
          <tr>
            <td style="background-color:#101010;padding:28px 32px;border-bottom:3px solid #C99A4A;">
              <p style="margin:0;font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:#E8C477;font-weight:600;">
                Top One Properties
              </p>
              <p style="margin:4px 0 0;font-size:12px;color:#D1D5DB;">
                Better Homes. Brighter Lives.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;font-weight:600;color:#101010;">
                ${escapeHtml(copy.heading)}
              </h1>
              <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#4B5563;">
                ${escapeHtml(copy.intro)}
              </p>
              <div style="margin:0 0 24px;padding:20px 24px;background-color:#FAF8F5;border:1px solid #E8C477;border-radius:6px;text-align:center;">
                <p style="margin:0 0 8px;font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#6B7280;font-weight:600;">
                  One-Time Verification Code
                </p>
                <p style="margin:0;font-size:32px;line-height:1.2;font-weight:700;letter-spacing:0.28em;color:#101010;font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;">
                  ${safeCode}
                </p>
                <p style="margin:10px 0 0;font-size:12px;color:#6B7280;">
                  This code expires in <strong style="color:#101010;">${escapeHtml(expiresLabel)}</strong> and can only be used once.
                </p>
              </div>
              <p style="margin:0 0 12px;font-size:13px;line-height:1.6;color:#4B5563;">
                For your security, never share this verification code with anyone. Top One Properties staff will never ask you for your OTP by phone or message.
              </p>
              <p style="margin:0;font-size:13px;line-height:1.6;color:#6B7280;">
                ${escapeHtml(copy.ignoreNote)}
              </p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#101010;padding:20px 32px;">
              <p style="margin:0;font-size:12px;font-weight:600;color:#FFFFFF;">
                Top One Properties — Ambala Real Estate Consultancy
              </p>
              <p style="margin:4px 0 0;font-size:12px;color:#9CA3AF;">
                Manav Chowk, Ambala City, Haryana, India
              </p>
              ${websiteLineHtml}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const textLines = [
    'TOP ONE PROPERTIES — Better Homes. Brighter Lives.',
    '',
    copy.heading,
    '',
    copy.intro,
    '',
    `Your verification code: ${params.code}`,
    `Valid for: ${expiresLabel} (single use only)`,
    '',
    'Security notice: Never share this code with anyone. Top One Properties staff will never ask you for your OTP.',
    copy.ignoreNote,
    '',
    'Top One Properties',
    'Manav Chowk, Ambala City, Haryana, India',
  ];

  if (cleanAppUrl) {
    textLines.push(`Website: ${cleanAppUrl}`);
  }

  return {
    subject: copy.subject,
    html,
    text: textLines.join('\n'),
  };
}
