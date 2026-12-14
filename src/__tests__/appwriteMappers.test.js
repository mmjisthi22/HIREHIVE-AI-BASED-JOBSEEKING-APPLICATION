import { describe, it, expect } from 'vitest';
import {
  mapJobSeekerRow,
  mapJobRow,
  mapApplicationRow,
  mapNotificationRow,
} from '../services/appwriteDb';

describe('Appwrite Data Mappers', () => {
  it('parses rich candidate profile JSON fields safely', () => {
    const mapped = mapJobSeekerRow({
      $id: 'js_1',
      $createdAt: '2026-01-01T00:00:00.000Z',
      user_id: 'u_1',
      full_name: 'Amara Fernando',
      skills: ['React', 'SQL'],
      soft_skills: ['Leadership'],
      certifications: ['AWS CCP'],
      projects_json: JSON.stringify([{ id: 1, title: 'Portfolio', url: 'https://amara.dev' }]),
      github_url: 'https://github.com/amara',
    });

    expect(mapped.id).toBe('js_1');
    expect(mapped.soft_skills).toEqual(['Leadership']);
    expect(mapped.certifications).toEqual(['AWS CCP']);
    expect(mapped.projects).toHaveLength(1);
    expect(mapped.projects[0].title).toBe('Portfolio');
  });

  it('infers category and work type when legacy job rows omit optional fields', () => {
    const mapped = mapJobRow(
      {
        $id: 'job_9',
        employer_id: 'emp_1',
        title: 'UI/UX Designer (Remote)',
        description: 'Design product interfaces remotely.',
        requirements: 'Figma, Prototyping',
        job_type: 'Full-Time',
        experience_level: '2 Years',
        status: 'Active',
      },
      {
        $id: 'emp_1',
        company_name: 'Verve Studio',
        location: 'Remote',
        industry: 'Design',
      }
    );

    expect(mapped.WorkType).toBe('Remote');
    expect(mapped.Category).toBe('Design & UX');
    expect(mapped.CompanyName).toBe('Verve Studio');
  });

  it('parses application status history and recruiter notes cleanly', () => {
    const history = [
      { status: 'Applied', timestamp: '2026-12-01T10:00:00.000Z' },
      { status: 'Short Listed', timestamp: '2026-12-02T14:00:00.000Z' },
    ];
    const mapped = mapApplicationRow({
      $id: 'app_1',
      job_seeker_id: 'js_1',
      employer_id: 'emp_1',
      job_id: 'job_1',
      status: 'Short Listed',
      applied_date: '2026-12-01T10:00:00.000Z',
      status_history_json: JSON.stringify(history),
      recruiter_notes: 'Strong React portfolio',
      interview_date: '2026-12-18 10:00 AM',
    });

    expect(mapped.StatusHistory).toHaveLength(2);
    expect(mapped.RecruiterNotes).toBe('Strong React portfolio');
    expect(mapped.InterviewDate).toBe('2026-12-18 10:00 AM');
  });

  it('maps multi-role notification fields cleanly', () => {
    const notif = mapNotificationRow({
      $id: 'n_1',
      recipient_user_id: 'emp_u_1',
      recipient_role: 'employer',
      action_url: '/applicants-management',
      title: 'New Application',
      message: 'Candidate applied.',
      viewed: false,
      date: '2026-12-14T09:00:00.000Z',
    });

    expect(notif.RecipientRole).toBe('employer');
    expect(notif.ActionUrl).toBe('/applicants-management');
    expect(notif.Viewed).toBe(false);
  });
});

