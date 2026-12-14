import { describe, it, expect } from 'vitest';
import {
  sanitizeHtml,
  safeExternalUrl,
  normalizeStringArray,
  calculateExperienceSummary,
} from '../utils/sanitize';
import { validatePassword } from '../utils/passwordUtils';
import { calculateProfileCompletion } from '../services/appwriteDb';

describe('Security & Validation Utilities', () => {
  it('strips dangerous XSS scripts and event handlers from HTML', () => {
    const dirty =
      '<p>Hello</p><script>alert("xss")</script><img src="x" onerror="evil()" /><a href="javascript:alert(1)">Click</a>';
    const clean = sanitizeHtml(dirty);
    expect(clean).toContain('Hello');
    expect(clean.toLowerCase()).not.toContain('alert("xss")');
    expect(clean.toLowerCase()).not.toContain('<script');
    expect(clean.toLowerCase()).not.toContain('onerror');
    expect(clean.toLowerCase()).not.toContain('javascript:');
  });

  it('allows only safe http/https URLs and blocks javascript/data schemes', () => {
    expect(safeExternalUrl('https://github.com/hirehive')).toBe('https://github.com/hirehive');
    expect(safeExternalUrl('http://example.com')).toBe('http://example.com/');
    expect(safeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(safeExternalUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(safeExternalUrl('')).toBeNull();
  });

  it('enforces strong password requirements', () => {
    expect(validatePassword('short1').valid).toBe(false);
    expect(validatePassword('alllettersonly').valid).toBe(false);
    expect(validatePassword('123456789').valid).toBe(false);
    expect(validatePassword('HireHive2026').valid).toBe(true);
  });

  it('normalizes arrays and comma-delimited strings consistently', () => {
    expect(normalizeStringArray(['React', ' Node ', ''])).toEqual(['React', 'Node']);
    expect(normalizeStringArray('React, SQL, Tailwind')).toEqual(['React', 'SQL', 'Tailwind']);
    expect(normalizeStringArray(null)).toEqual([]);
  });

  it('calculates multi-role work experience accurately', () => {
    const summary = calculateExperienceSummary([
      { from: '2021-01-01', to: '2023-01-01' },
      { from: '2023-06-01', to: '2024-06-01' },
    ]);
    expect(summary.totalYears).toBe(3);
    expect(summary.totalMonths).toBe(36);
  });

  it('computes candidate profile completion score deterministically', () => {
    const empty = calculateProfileCompletion(null);
    expect(empty.percentage).toBe(0);

    const complete = calculateProfileCompletion({
      full_name: 'Nadia Silva',
      phone_number: '+94771234567',
      professional_bio: 'Full-stack React and Node.js engineer with 4 years building SaaS platforms.',
      skills: ['React', 'JavaScript', 'Appwrite'],
      workExperience: [{ role: 'Engineer', company: 'NovaTech' }],
      education: [{ title: 'BSc CS', university: 'UOM' }],
      cv_link: 'https://nyc.cloud.appwrite.io/v1/storage/file',
      profile_photo: 'https://nyc.cloud.appwrite.io/v1/storage/photo',
      github_url: 'https://github.com/nadia',
      projects: [{ title: 'HireHive' }],
    });
    expect(complete.percentage).toBe(100);
    expect(complete.missing).toEqual([]);
  });
});
