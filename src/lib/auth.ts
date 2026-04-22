import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import nodemailer from 'nodemailer';

export function generateOTP(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}
export async function hashPassword(p: string): Promise<string> { return bcrypt.hash(p, 12); }
export async function verifyPassword(p: string, h: string): Promise<boolean> { return bcrypt.compare(p, h); }
export function validatePasswordStrength(pw: string): { valid: boolean; message: string } {
  if (pw.length < 8)                return { valid: false, message: 'At least 8 characters' };
  if (!/[A-Z]/.test(pw))            return { valid: false, message: 'Need uppercase letter' };
  if (!/[a-z]/.test(pw))            return { valid: false, message: 'Need lowercase letter' };
  if (!/[0-9]/.test(pw))            return { valid: false, message: 'Need a number' };
  if (!/[!@#$%^&*_\-+=?]/.test(pw)) return { valid: false, message: 'Need special character' };
  return { valid: true, message: 'Strong password' };
}
export function createSessionToken(userId: string): string {
  return Buffer.from(`${userId}.${Date.now()}.${crypto.randomBytes(16).toString('hex')}`).toString('base64');
}
export function verifySessionToken(token: string): string | null {
  try {
    const p = Buffer.from(token, 'base64').toString().split('.');
    if (p.length < 3) return null;
    return /^[a-f\d]{24}$/i.test(p[0]) ? p[0] : null;
  } catch { return null; }
}
export const createSession = createSessionToken;
export function generateResetToken(): string { return crypto.randomBytes(32).toString('hex'); }

export async function sendEmail(to: string, subject: string, html: string, text: string): Promise<boolean> {
  const smtpPass = process.env.SMTP_PASS || '';
  if (!smtpPass) {
    console.log(`\n${'='.repeat(50)}\n📧 DEMO — set SMTP_PASS for real emails\n   TO: ${to}\n   MSG: ${text}\n${'='.repeat(50)}\n`);
    return true;
  }
  const smtpUser = process.env.SMTP_USER || 'opsingh26122002@gmail.com';
  try {
    const t = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: false,
      auth: { user: smtpUser, pass: smtpPass },
      tls: { rejectUnauthorized: false },
    } as any);
    await t.sendMail({
      from: process.env.SMTP_FROM || `Secure Voting System <${smtpUser}>`,
      to, subject, html, text,
    });
    console.log(`✅ Email sent → ${to}`);
    return true;
  } catch (err) {
    console.error(`❌ SMTP: ${err instanceof Error ? err.message : err}`);
    console.log(`[OTP FALLBACK] ${to}: ${text}`);
    return true;
  }
}

export async function sendOTP(email: string, otp: string, type = 'login'): Promise<boolean> {
  const labels: Record<string, string> = {
    login: 'Login Verification', signup: 'Email Verification',
    reset: 'Password Reset', email_verify: 'Email Verification',
  };
  const label = labels[type] || 'Verification';
  const html = `<!DOCTYPE html><html lang="en"><body style="margin:0;background:#0d1117;font-family:Arial,sans-serif">
<div style="max-width:500px;margin:32px auto;background:#161b22;border-radius:14px;border:1px solid #30363d;overflow:hidden">
  <div style="background:linear-gradient(135deg,#0ea5e9,#6366f1);padding:24px 28px">
    <h1 style="margin:0;color:#fff;font-size:20px;font-weight:700">🗳 Secure Voting System</h1>
    <p style="margin:4px 0 0;color:rgba(255,255,255,.85);font-size:13px">${label}</p>
  </div>
  <div style="padding:28px">
    <p style="color:#e2e8f0;margin:0 0 16px;font-size:14px">Your one-time code (valid <strong style="color:#f59e0b">10 minutes</strong>):</p>
    <div style="background:#0d1117;border:2px solid #0ea5e9;border-radius:10px;padding:22px;text-align:center">
      <span style="font-size:44px;font-weight:800;color:#0ea5e9;letter-spacing:16px;font-family:monospace">${otp}</span>
    </div>
    <p style="color:#475569;font-size:11px;margin-top:16px">Do not share this code. If you didn't request it, ignore this email.</p>
  </div>
  <div style="background:#0d1117;padding:12px 28px;border-top:1px solid #1e293b;text-align:center">
    <p style="color:#334155;font-size:10px;margin:0">© 2026 Secure Voting System · Made with ❤️ in India by Om Prakash Singh</p>
  </div>
</div></body></html>`;
  return sendEmail(email, `[SVS] ${label}: ${otp}`, html, `Your OTP: ${otp} — Valid 10 min. Don't share.`);
}

export async function sendPasswordResetEmail(email: string, token: string): Promise<boolean> {
  const url = `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/reset-password?token=${token}`;
  const html = `<!DOCTYPE html><html><body style="margin:0;background:#0d1117;font-family:Arial,sans-serif">
<div style="max-width:500px;margin:32px auto;background:#161b22;border-radius:14px;border:1px solid #30363d;overflow:hidden">
  <div style="background:linear-gradient(135deg,#0ea5e9,#6366f1);padding:24px 28px"><h1 style="margin:0;color:#fff;font-size:20px">🔐 Password Reset</h1></div>
  <div style="padding:28px">
    <p style="color:#e2e8f0">Click to reset — expires in <strong style="color:#f59e0b">1 hour</strong>.</p>
    <div style="text-align:center;margin:24px 0"><a href="${url}" style="background:#0ea5e9;color:#000;padding:12px 32px;border-radius:8px;text-decoration:none;font-weight:700">Reset Password</a></div>
    <p style="color:#475569;font-size:11px;word-break:break-all">${url}</p>
  </div>
</div></body></html>`;
  return sendEmail(email, '[SVS] Password Reset', html, `Reset: ${url}`);
}

export async function sendWelcomeEmail(email: string, name: string, voterId: string): Promise<boolean> {
  return sendEmail(email, '[SVS] Welcome!',
    `<div style="font-family:Arial;padding:24px;background:#161b22;color:#e2e8f0;border-radius:12px;max-width:500px;margin:32px auto">Welcome <strong>${name}</strong>! Voter ID: <strong style="color:#0ea5e9">${voterId}</strong></div>`,
    `Welcome ${name}! Voter ID: ${voterId}`);
}

export async function sendVoteConfirmationEmail(email: string, name: string, title: string, receiptId: string): Promise<boolean> {
  return sendEmail(email, '[SVS] Vote Recorded',
    `<div style="font-family:Arial;padding:24px;background:#161b22;color:#e2e8f0;border-radius:12px;max-width:500px;margin:32px auto">Hi <strong>${name}</strong>, vote for <strong>${title}</strong> recorded. Receipt: <code style="color:#0ea5e9">${receiptId}</code></div>`,
    `Vote receipt: ${receiptId}`);
}
