const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PH_MOBILE_RE = /^09\d{9}$/;
const PIN_RE = /^\d{6}$/;
const UUID_OR_ID_RE = /^[a-zA-Z0-9_-]{3,80}$/;
const CONTROL_CHAR_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
const INJECTION_RE = /<script\b|javascript:|on(?:error|load|click)=|\bunion\s+select\b|;\s*(?:drop|delete|truncate)\b|--\s*$/i;

export function cleanText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function isSafeText(value: string): boolean {
  return !CONTROL_CHAR_RE.test(value) && !INJECTION_RE.test(value);
}

export function isValidId(value: unknown): value is string {
  return typeof value === 'string' && UUID_OR_ID_RE.test(value.trim());
}

export function isValidEmail(value: string): boolean {
  const v = value.trim();
  return v.length <= 120 && EMAIL_RE.test(v) && isSafeText(v);
}

export function isValidPhPhone(value: string): boolean {
  return PH_MOBILE_RE.test(value.replace(/\D/g, ''));
}

export function isValidContactInfo(value: string): boolean {
  const v = value.trim();
  if (!isSafeText(v) || v.length < 5 || v.length > 160) return false;
  if (v.includes('·')) {
    const parts = v.split('·').map((p) => p.trim()).filter(Boolean);
    return parts.length > 0 && parts.every((p) => (p.includes('@') ? isValidEmail(p) : isValidPhPhone(p)));
  }
  if (v.includes('@')) return isValidEmail(v);
  const digits = v.replace(/\D/g, '');
  return /^[+\d()\s.-]+$/.test(v) && digits.length >= 7 && digits.length <= 15;
}

export function validateAdminPassword(password: string): string | null {
  if (
    password.length < 12 ||
    !/[a-z]/.test(password) ||
    !/[A-Z]/.test(password) ||
    !/\d/.test(password) ||
    !/[^A-Za-z0-9]/.test(password)
  ) {
    return 'Password must be at least 12 characters and include uppercase, lowercase, number, and special character.';
  }
  return null;
}

export function validatePinFormat(pin: unknown): string | null {
  if (typeof pin !== 'string' || !PIN_RE.test(pin.trim())) {
    return 'PIN must be exactly 6 numeric digits.';
  }
  return null;
}

export function validateTotpOrRecovery(code: unknown): string | null {
  if (typeof code !== 'string') return 'Enter a 6-digit authenticator code or recovery code.';
  const trimmed = code.trim();
  if (/^\d{6}$/.test(trimmed) || /^[A-F0-9]{4}-[A-F0-9]{4}$/i.test(trimmed)) {
    return null;
  }
  return 'Enter a valid 6-digit TOTP code or XXXX-XXXX recovery code.';
}

export function validateInquiryPayload(body: Record<string, unknown>): string | null {
  const customerName = cleanText(body.customerName);
  const contactInfo = cleanText(body.contactInfo);
  const email = cleanText(body.email);
  const serviceId = cleanText(body.serviceId);
  const message = cleanText(body.message);
  const isGeneralInquiry = serviceId === 'General Inquiry';

  if (customerName.length < 2 || customerName.length > 100 || !isSafeText(customerName)) {
    return 'Enter a valid full name (2–100 characters).';
  }
  if (!isValidPhPhone(contactInfo) && !isValidContactInfo(contactInfo)) {
    return 'Enter a valid 11-digit Philippine mobile number starting with 09.';
  }
  if (email && !isValidEmail(email)) {
    return "Enter a valid email address containing '@'.";
  }
  if (!serviceId || (!isValidId(serviceId) && serviceId !== 'General Inquiry')) {
    return 'Select a valid service.';
  }
  if (message.length < (isGeneralInquiry ? 2 : 10) || message.length > 2000 || !isSafeText(message)) {
    return isGeneralInquiry
      ? 'Question must be safe text between 2 and 2000 characters.'
      : 'Message must be safe text between 10 and 2000 characters.';
  }
  return null;
}

export function validateServiceOrderFieldAnswers(
  fields: ServiceOrderFieldRecord[],
  rawAnswers: unknown,
  hasArtwork: boolean,
  allowUnconfiguredAnswers = false,
): { error: string | null; answers: ServiceOrderFieldAnswerRecord[] } {
  if (allowUnconfiguredAnswers) {
    if (rawAnswers === undefined || (Array.isArray(rawAnswers) && rawAnswers.length === 0)) {
      return { error: null, answers: [] };
    }
    if (!Array.isArray(rawAnswers) || rawAnswers.length > 20) {
      return { error: 'Please review the service form answers and try again.', answers: [] };
    }
    const seen = new Set<string>();
    const answers: ServiceOrderFieldAnswerRecord[] = [];
    for (const raw of rawAnswers) {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { error: 'Please review the service form answers and try again.', answers: [] };
      const item = raw as Record<string, unknown>;
      const key = cleanText(item.key);
      const label = cleanText(item.label);
      const value = typeof item.value === 'string' ? item.value : '';
      if (!/^[a-zA-Z][a-zA-Z0-9_-]{1,59}$/.test(key) || seen.has(key) || !label || label.length > 80 || value.length > 500 || !isSafeText(label) || !isSafeText(value)) {
        return { error: 'Please review the service form answers and try again.', answers: [] };
      }
      seen.add(key);
      answers.push({ key, label, value });
    }
    return { error: null, answers };
  }

  if (fields.length === 0) {
    if (rawAnswers === undefined || (Array.isArray(rawAnswers) && rawAnswers.length === 0)) return { error: null, answers: [] };
    return { error: 'The service form has changed. Refresh the page and try again.', answers: [] };
  }
  if (rawAnswers !== undefined && !Array.isArray(rawAnswers)) {
    return { error: 'Please review the service form answers and try again.', answers: [] };
  }
  const submitted = new Map<string, string>();
  for (const raw of (Array.isArray(rawAnswers) ? rawAnswers : [])) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { error: 'Please review the service form answers and try again.', answers: [] };
    }
    const item = raw as Record<string, unknown>;
    const key = cleanText(item.key);
    const value = typeof item.value === 'string' ? item.value : '';
    if (!key || submitted.has(key) || value.length > 500 || !isSafeText(value)) {
      return { error: 'Please review the service form answers and try again.', answers: [] };
    }
    submitted.set(key, value);
  }
  if ([...submitted.keys()].some((key) => !fields.some((field) => field.key === key))) {
    return { error: 'The service form has changed. Refresh the page and try again.', answers: [] };
  }

  const answers: ServiceOrderFieldAnswerRecord[] = [];
  for (const field of fields) {
    if (field.condition) {
      const parentValue = submitted.get(field.condition.fieldKey) ?? (fields.find((candidate) => candidate.key === field.condition?.fieldKey)?.kind === 'checkbox' ? 'false' : '');
      if (parentValue !== field.condition.value) continue;
    }
    const value = submitted.get(field.key) ?? (field.kind === 'checkbox' ? 'false' : '');
    const hasValue = value.trim().length > 0;
    const requiredSatisfied = field.kind === 'checkbox' ? value === 'true' : hasValue;
    const conditionRequired = Boolean(field.condition?.requiredWhenMatched);
    const missingRequiredArtwork = field.kind === 'artwork' && !hasArtwork;
    const missingRequiredAnswer = field.kind === 'checkbox' ? value !== 'true' : !hasValue;
    if ((field.required || field.requiredWithoutArtwork || conditionRequired)
      && !(field.requiredWithoutArtwork && hasArtwork)
      && (field.kind === 'artwork' ? missingRequiredArtwork : missingRequiredAnswer)) {
      return {
        error: field.kind === 'artwork' ? 'Upload a photo or file before submitting this request.' : `${field.label} is required.`,
        answers: [],
      };
    }
    if (hasValue && field.kind === 'number' && !Number.isFinite(Number(value))) {
      return { error: `Enter a valid number for ${field.label}.`, answers: [] };
    }
    if (hasValue && field.kind === 'number' && ((field.min !== undefined && Number(value) < field.min) || (field.max !== undefined && Number(value) > field.max))) {
      return { error: `Enter a value within the allowed range for ${field.label}.`, answers: [] };
    }
    if (hasValue && field.validation === 'whole-number' && !/^\d+$/.test(value)) {
      return { error: `Enter a whole number for ${field.label}.`, answers: [] };
    }
    if (hasValue && field.validation === 'positive-whole-number' && (!/^\d+$/.test(value) || Number(value) < 1)) {
      return { error: `Enter a whole number greater than zero for ${field.label}.`, answers: [] };
    }
    if (hasValue && field.validation === 'calendar-year' && !/^\d{4}$/.test(value)) {
      return { error: `Enter the year using four digits for ${field.label}.`, answers: [] };
    }
    if (hasValue && field.maxLength !== undefined && value.length > field.maxLength) {
      return { error: `${field.label} must be ${field.maxLength} characters or fewer.`, answers: [] };
    }
    if (hasValue && field.kind === 'select' && !field.options?.includes(value)) {
      return { error: `Choose a valid option for ${field.label}.`, answers: [] };
    }
    if (hasValue && field.kind === 'checkbox' && value !== 'true' && value !== 'false') {
      return { error: `Choose a valid answer for ${field.label}.`, answers: [] };
    }
    if (hasValue && field.kind === 'date') {
      const date = new Date(`${value}T00:00:00.000Z`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
        return { error: `Enter a valid date for ${field.label}.`, answers: [] };
      }
      if (field.validation === 'today-or-future' && value < new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' })) {
        return { error: `Choose today or a future date for ${field.label}.`, answers: [] };
      }
    }
    answers.push({ key: field.key, label: field.label, value });
  }
  return { error: null, answers };
}

export function validateClientPayload(body: Record<string, unknown>): string | null {
  const fullName = cleanText(body.fullName);
  const contactInfo = cleanText(body.contactInfo);
  const notes = cleanText(body.notes);

  if (fullName.length < 2 || fullName.length > 100 || !isSafeText(fullName)) {
    return 'Customer name must be 2–100 valid characters.';
  }
  if (contactInfo && !isValidContactInfo(contactInfo)) {
    return 'Provide a valid email address or 7–15 digit phone number.';
  }
  if (notes.length > 500 || !isSafeText(notes)) {
    return 'Notes must be safe text up to 500 characters.';
  }
  return null;
}

export function validateReplyPayload(body: Record<string, unknown>): string | null {
  const text = cleanText(body.responseText ?? body.messageText);
  const hasImage = typeof body.imageDataUrl === 'string' && body.imageDataUrl.length > 0;
  if (hasImage && !text) return null;
  if (text.length < 2 || text.length > 2000 || !isSafeText(text)) {
    return 'Reply must be safe text between 2 and 2000 characters.';
  }
  return null;
}

export function validateReviewPayload(body: Record<string, unknown>): string | null {
  const author = cleanText(body.author);
  const quote = cleanText(body.quote);
  const rating = Number(body.rating ?? 5);

  if (author.length < 2 || author.length > 80 || !isSafeText(author)) {
    return 'Author name must be 2–80 valid characters.';
  }
  if (quote.length < 8 || quote.length > 400 || !isSafeText(quote)) {
    return 'Review must be safe text between 8 and 400 characters.';
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return 'Rating must be between 1 and 5.';
  }
  return null;
}

const MAX_SERVICE_REVIEW_PHOTO_BYTES = 450 * 1024;
const SERVICE_REVIEW_IMAGE_DATA_URL_RE = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/i;

export function validateServiceReviewPayload(body: Record<string, unknown>): string | null {
  if (!isValidId(body.inquiryId)) return 'Select a completed order to review.';

  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return 'Choose a star rating from 1 to 5.';
  }

  const reviewText = cleanText(body.reviewText);
  if (reviewText.length < 8 || reviewText.length > 1000 || !isSafeText(reviewText)) {
    return 'Write a review between 8 and 1000 safe characters.';
  }

  const photoDataUrls = body.photoDataUrls === undefined ? [] : body.photoDataUrls;
  if (!Array.isArray(photoDataUrls) || photoDataUrls.length > 3) {
    return 'Upload up to 3 photos with your review.';
  }
  for (const photo of photoDataUrls) {
    if (typeof photo !== 'string') return 'Choose a JPG, PNG, or WebP photo.';
    const match = SERVICE_REVIEW_IMAGE_DATA_URL_RE.exec(photo);
    if (!match || match[1]!.length % 4 !== 0) return 'Choose a valid JPG, PNG, or WebP photo.';
    if (Buffer.from(match[1]!, 'base64').length > MAX_SERVICE_REVIEW_PHOTO_BYTES) {
      return 'Each review photo must be 450 KB or smaller.';
    }
  }

  return null;
}
import type { ServiceOrderFieldAnswerRecord, ServiceOrderFieldRecord } from '../db/types.js';
