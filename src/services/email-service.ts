import { Env } from '../config';

export interface EmailPayload {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface EmailSendResult {
  sent: boolean;
  skipped?: boolean;
  provider: string;
  messageId?: string;
  error?: string;
}

export interface SmtpSocket {
  readable: ReadableStream<Uint8Array>;
  writable: WritableStream<Uint8Array>;
  startTls?: () => SmtpSocket;
  close: () => Promise<void>;
}

export type SocketConnector = (
  address: { hostname: string; port: number },
  options: { secureTransport: 'on' | 'starttls' | 'off'; allowHalfOpen?: boolean }
) => SmtpSocket;

const EMAIL_ADDRESS_REGEX = /^[^\s@<>()[\]\\,;:\s@"]+@[^\s@<>()[\]\\,;:\s@"]+\.[^\s@<>()[\]\\,;:\s@"]+$/;

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Prevents SMTP header / CRLF injection by stripping CR/LF and control characters.
 */
export function sanitizeHeaderValue(input: string): string {
  return input.replace(/[\r\n\0]+/g, ' ').trim();
}

/**
 * Escapes leading dots on lines per RFC 5321 Section 4.5.2 (transparency).
 */
export function dotStuffSmtpBody(body: string): string {
  return body.replace(/\r?\n/g, '\r\n').replace(/(^|\r\n)\./g, '$1..');
}

function toBase64Utf8(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function buildOtpEmailTemplate(params: {
  otp: string;
  purpose: string;
  expiryMinutes: number;
}): { subject: string; html: string; text: string } {
  const safeOtp = escapeHtml(params.otp);
  const purposeLabel =
    params.purpose === 'password_reset'
      ? 'Password Reset'
      : params.purpose === 'login_verification'
        ? 'Login Verification'
        : 'Email Verification';

  const subject = `RyuBreed Academia — ${purposeLabel} Code (${params.otp})`;
  const text = [
    `RyuBreed Academia — ${purposeLabel}`,
    '',
    `Your one-time verification code is: ${params.otp}`,
    `This code expires in ${params.expiryMinutes} minutes.`,
    '',
    'If you did not request this code, please ignore this email.',
  ].join('\n');

  const html = `
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #111827;">
  <h2 style="margin: 0 0 12px; font-size: 20px; color: #0f172a;">RyuBreed Academia</h2>
  <p style="margin: 0 0 16px; font-size: 14px; color: #334155;">Use the verification code below to complete your <strong>${escapeHtml(purposeLabel)}</strong>:</p>
  <div style="background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 8px; padding: 16px; text-align: center; margin: 16px 0;">
    <span style="font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #0f172a;">${safeOtp}</span>
  </div>
  <p style="margin: 0 0 8px; font-size: 13px; color: #475569;">This code is valid for <strong>${params.expiryMinutes} minutes</strong> and can only be used once.</p>
  <p style="margin: 16px 0 0; font-size: 12px; color: #64748b;">If you did not request this code, you can safely ignore this email.</p>
</div>`.trim();

  return { subject, html, text };
}

export function buildLoginNotificationTemplate(params: {
  email: string;
  timestampIso: string;
  method?: string;
  deviceInfo?: string;
  ipAddress?: string;
}): { subject: string; html: string; text: string } {
  const safeEmail = escapeHtml(params.email);
  const safeTime = escapeHtml(params.timestampIso);
  const safeMethod = escapeHtml(params.method || 'Email & Password');
  const safeDevice = params.deviceInfo ? escapeHtml(params.deviceInfo) : null;
  const safeIp = params.ipAddress ? escapeHtml(params.ipAddress) : null;

  const subject = 'RyuBreed Academia — New Sign-In Detected';
  const textLines = [
    'RyuBreed Academia — Security Alert',
    '',
    `A sign-in to your account (${params.email}) was recorded.`,
    `Time (UTC): ${params.timestampIso}`,
    `Method: ${params.method || 'Email & Password'}`,
  ];
  if (params.deviceInfo) textLines.push(`Device: ${params.deviceInfo}`);
  if (params.ipAddress) textLines.push(`IP Address: ${params.ipAddress}`);
  textLines.push('', 'If this was not you, please reset your password immediately.');

  const html = `
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #111827;">
  <h2 style="margin: 0 0 12px; font-size: 20px; color: #0f172a;">New Sign-In to RyuBreed Academia</h2>
  <p style="margin: 0 0 16px; font-size: 14px; color: #334155;">We detected a new sign-in to <strong>${safeEmail}</strong>:</p>
  <table style="width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 16px;">
    <tr><td style="padding: 6px 0; color: #64748b;">Time (UTC)</td><td style="padding: 6px 0; color: #0f172a; font-weight: 500;">${safeTime}</td></tr>
    <tr><td style="padding: 6px 0; color: #64748b;">Method</td><td style="padding: 6px 0; color: #0f172a; font-weight: 500;">${safeMethod}</td></tr>
    ${safeDevice ? `<tr><td style="padding: 6px 0; color: #64748b;">Device</td><td style="padding: 6px 0; color: #0f172a; font-weight: 500;">${safeDevice}</td></tr>` : ''}
    ${safeIp ? `<tr><td style="padding: 6px 0; color: #64748b;">IP Address</td><td style="padding: 6px 0; color: #0f172a; font-weight: 500;">${safeIp}</td></tr>` : ''}
  </table>
  <p style="margin: 0; font-size: 12px; color: #dc2626;">If you did not sign in, please reset your password immediately.</p>
</div>`.trim();

  return { subject, html, text: textLines.join('\n') };
}

class SmtpLineReader {
  private reader: ReadableStreamDefaultReader<Uint8Array>;
  private decoder = new TextDecoder();
  private buffer = '';

  constructor(readable: ReadableStream<Uint8Array>) {
    this.reader = readable.getReader();
  }

  async readResponse(timeoutMs = 15000): Promise<{ code: number; lines: string[] }> {
    const lines: string[] = [];
    const deadline = Date.now() + timeoutMs;

    while (true) {
      const nlIndex = this.buffer.indexOf('\n');
      if (nlIndex !== -1) {
        const rawLine = this.buffer.slice(0, nlIndex).replace(/\r$/, '');
        this.buffer = this.buffer.slice(nlIndex + 1);
        lines.push(rawLine);

        // Multi-line SMTP reply has '-' at index 3; final line has ' ' or end-of-line
        if (/^\d{3}(?: |$)/.test(rawLine)) {
          return {
            code: parseInt(rawLine.slice(0, 3), 10),
            lines,
          };
        }
        continue;
      }

      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        throw new Error('SMTP server response timeout');
      }

      const readPromise = this.reader.read();
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('SMTP server response timeout')), remaining)
      );
      const { value, done } = await Promise.race([readPromise, timeoutPromise]);
      if (done) {
        throw new Error('SMTP connection closed unexpectedly');
      }
      if (value) {
        this.buffer += this.decoder.decode(value, { stream: true });
      }
    }
  }

  release(): void {
    try {
      this.reader.releaseLock();
    } catch {
      // ignore if already released
    }
  }
}

export class EmailService {
  private env: Env;
  private socketConnector?: SocketConnector;

  constructor(env: Env, socketConnector?: SocketConnector) {
    this.env = env;
    this.socketConnector = socketConnector;
  }

  private async openSocket(
    hostname: string,
    port: number,
    secureTransport: 'on' | 'starttls' | 'off'
  ): Promise<SmtpSocket> {
    if (this.socketConnector) {
      return this.socketConnector({ hostname, port }, { secureTransport, allowHalfOpen: false });
    }
    // Dynamic import avoids breaking Node.js test runner while using native Worker sockets in production.
    const mod = (await import('cloudflare:sockets')) as { connect: SocketConnector };
    return mod.connect({ hostname, port }, { secureTransport, allowHalfOpen: false });
  }

  private extractEmailAddress(header: string): string {
    const clean = sanitizeHeaderValue(header);
    const match = clean.match(/<([^>]+)>/);
    return (match ? match[1] : clean).trim();
  }

  async sendEmail(payload: EmailPayload): Promise<EmailSendResult> {
    const host = (this.env.SMTP_HOST || 'smtp.gmail.com').trim();
    const port = Number(this.env.SMTP_PORT || 587);
    const user = (this.env.SMTP_USER || '').trim();
    const pass = (this.env.SMTP_PASS || '').trim();
    const useTlsFlag = String(this.env.SMTP_USE_TLS ?? 'true').toLowerCase() !== 'false';

    if (!user || !pass) {
      if ((this.env.ENVIRONMENT || '').toLowerCase() === 'production') {
        return {
          sent: false,
          provider: 'smtp',
          error: 'SMTP service is not configured (missing SMTP_USER or SMTP_PASS)',
        };
      }
      console.warn(`[EmailService] SMTP credentials not configured; skipping email to ${payload.to}`);
      return {
        sent: true,
        skipped: true,
        provider: 'smtp-noop',
      };
    }

    const recipient = this.extractEmailAddress(payload.to);
    if (!EMAIL_ADDRESS_REGEX.test(recipient)) {
      return {
        sent: false,
        provider: 'smtp',
        error: 'Invalid recipient email address',
      };
    }

    const fromHeader = sanitizeHeaderValue(
      this.env.SMTP_FROM || `RyuBreed Academia <${user}>`
    );
    const senderEnvelope = this.extractEmailAddress(fromHeader);
    if (!EMAIL_ADDRESS_REGEX.test(senderEnvelope)) {
      return {
        sent: false,
        provider: 'smtp',
        error: 'Invalid SMTP_FROM sender address',
      };
    }

    const safeSubject = sanitizeHeaderValue(payload.subject);
    const implicitTls = port === 465;
    const initialTransport: 'on' | 'starttls' | 'off' = implicitTls
      ? 'on'
      : useTlsFlag
        ? 'starttls'
        : 'off';

    let socket: SmtpSocket | null = null;
    let reader: SmtpLineReader | null = null;
    let writer: WritableStreamDefaultWriter<Uint8Array> | null = null;
    const encoder = new TextEncoder();

    const writeCmd = async (line: string) => {
      if (!writer) throw new Error('SMTP writer unavailable');
      await writer.write(encoder.encode(`${line}\r\n`));
    };

    const expectCode = async (expected: number[], step: string) => {
      if (!reader) throw new Error('SMTP reader unavailable');
      const res = await reader.readResponse();
      if (!expected.includes(res.code)) {
        throw new Error(`SMTP ${step} failed (${res.code}): ${res.lines.join(' ')}`);
      }
      return res;
    };

    try {
      socket = await this.openSocket(host, port, initialTransport);
      reader = new SmtpLineReader(socket.readable);
      writer = socket.writable.getWriter();

      // 1. Server greeting
      await expectCode([220], 'greeting');

      // 2. EHLO
      await writeCmd('EHLO ryubreed-worker.local');
      await expectCode([250], 'EHLO');

      // 3. Upgrade via STARTTLS before sending credentials when not on implicit TLS (465)
      if (!implicitTls && useTlsFlag) {
        if (typeof socket.startTls !== 'function') {
          throw new Error('SMTP STARTTLS not supported by socket');
        }
        await writeCmd('STARTTLS');
        await expectCode([220], 'STARTTLS');

        reader.release();
        writer.releaseLock();
        socket = socket.startTls();
        reader = new SmtpLineReader(socket.readable);
        writer = socket.writable.getWriter();

        await writeCmd('EHLO ryubreed-worker.local');
        await expectCode([250], 'EHLO after STARTTLS');
      }

      // 4. Authenticate via AUTH LOGIN (compatible with Gmail, Outlook, Zoho, custom SMTP)
      await writeCmd('AUTH LOGIN');
      await expectCode([334], 'AUTH LOGIN');
      await writeCmd(toBase64Utf8(user));
      await expectCode([334], 'AUTH username');
      await writeCmd(toBase64Utf8(pass));
      await expectCode([235], 'AUTH password');

      // 5. Envelope
      await writeCmd(`MAIL FROM:<${senderEnvelope}>`);
      await expectCode([250], 'MAIL FROM');
      await writeCmd(`RCPT TO:<${recipient}>`);
      await expectCode([250, 251], 'RCPT TO');

      // 6. Message DATA (RFC 5322 multipart/alternative with RFC 5321 dot-stuffing)
      await writeCmd('DATA');
      await expectCode([354], 'DATA');

      const boundary = `ryubreed_${crypto.randomUUID().replace(/-/g, '')}`;
      const senderDomain = senderEnvelope.split('@')[1] || 'gmail.com';
      const messageId = `<${crypto.randomUUID()}@${senderDomain}>`;
      const mimeMessage = [
        `From: ${fromHeader}`,
        `To: <${recipient}>`,
        `Subject: ${safeSubject}`,
        `Date: ${new Date().toUTCString()}`,
        `Message-ID: ${messageId}`,
        'MIME-Version: 1.0',
        `Content-Type: multipart/alternative; boundary="${boundary}"`,
        '',
        `--${boundary}`,
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: 8bit',
        '',
        payload.text,
        '',
        `--${boundary}`,
        'Content-Type: text/html; charset=UTF-8',
        'Content-Transfer-Encoding: 8bit',
        '',
        payload.html,
        '',
        `--${boundary}--`,
      ].join('\r\n');

      const stuffed = dotStuffSmtpBody(mimeMessage);
      await writer.write(encoder.encode(`${stuffed}\r\n.\r\n`));
      await expectCode([250], 'DATA end');

      await writeCmd('QUIT').catch(() => {});
      return {
        sent: true,
        provider: 'smtp',
        messageId,
      };
    } catch (err: unknown) {
      return {
        sent: false,
        provider: 'smtp',
        error: err instanceof Error ? err.message : 'SMTP delivery error',
      };
    } finally {
      reader?.release();
      try {
        writer?.releaseLock();
      } catch {
        // ignore
      }
      try {
        await socket?.close();
      } catch {
        // ignore
      }
    }
  }
}
