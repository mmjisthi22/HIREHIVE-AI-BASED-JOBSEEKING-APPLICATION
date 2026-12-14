import { describe, it, expect } from 'vitest';
import {
  fallbackEligibilityAnalysis,
  fallbackResumeAnalysis,
} from '../services/aiEligibilityService';

describe('Explainable AI Matching & Resume Analysis Engine', () => {
  const sampleJob = {
    JobID: 'job_1',
    Title: 'Senior Frontend Engineer (React)',
    CompanyName: 'NovaTech Labs',
    Description: 'Build responsive React and Tailwind CSS applications integrated with REST APIs.',
    Requirements: 'React, JavaScript, Tailwind CSS, Vite, REST APIs, Git, Docker',
    ExperienceLevel: '3 Years',
    Location: 'Remote',
    WorkType: 'Remote',
  };

  const strongCandidate = {
    id: 'seeker_1',
    skills: ['React', 'JavaScript', 'Tailwind CSS', 'Git', 'REST'],
    soft_skills: ['Communication'],
    professional_bio: 'Frontend engineer with 4 years building scalable React web platforms and APIs.',
    workExperience: [{ role: 'Frontend Developer', company: 'TechCo', from: '2021-01-01', to: '2025-01-01' }],
    education: [{ title: 'BSc Software Engineering', university: 'SLIIT' }],
    projects: [{ title: 'Analytics UI' }],
    preferred_role: 'Frontend',
    preferred_location: 'Remote',
  };

  it('produces reproducible, explainable weighted match scores with matched and missing skills', () => {
    const first = fallbackEligibilityAnalysis(strongCandidate, sampleJob);
    const second = fallbackEligibilityAnalysis(strongCandidate, sampleJob);

    expect(first.percentage).toBe(second.percentage);
    expect(first.percentage).toBeGreaterThanOrEqual(70);
    expect(first.matchedSkills).toContain('React');
    expect(first.missingSkills).toContain('Docker');
    expect(first.scoreBreakdown).toBeTruthy();

    const breakdownSum =
      first.scoreBreakdown.skills.score +
      first.scoreBreakdown.experience.score +
      first.scoreBreakdown.educationAndProfile.score +
      first.scoreBreakdown.preferences.score;
    expect(first.percentage).toBe(Math.max(12, Math.min(breakdownSum, 98)));
    expect(first.learningPlan.length).toBeGreaterThan(0);
    expect(first.learningPlan[0]).toHaveProperty('priority');
    expect(first.learningPlan[0]).toHaveProperty('resource');
    expect(first.learningPlan[0]).toHaveProperty('project');
  });

  it('identifies transferable partial skills when related framework is present', () => {
    const vueCandidate = {
      id: 'seeker_2',
      skills: ['Vue', 'JavaScript'],
      professional_bio: 'Frontend developer specializing in Vue applications.',
    };
    const res = fallbackEligibilityAnalysis(vueCandidate, sampleJob);
    expect(res.partialSkills.some((p) => p.toLowerCase().includes('react'))).toBe(true);
  });

  it('audits resume content accurately without fabricating unlisted skills', () => {
    const sampleResume = `
      Alex Perera
      alex@example.com | +94 77 123 4567 | https://github.com/alexperera
      EXPERIENCE
      - Built React & Node.js applications reducing API latency by 35% for 5000+ users.
      EDUCATION
      - BSc in Computer Science, University of Colombo
      PROJECTS
      - HireHive AI Job Board built with React, Tailwind CSS, and Appwrite
    `;
    const audit = fallbackResumeAnalysis(sampleResume, sampleJob);
    expect(audit.overallScore).toBeGreaterThanOrEqual(65);
    expect(audit.detectedSkills).toContain('React');
    expect(audit.detectedSkills).not.toContain('Kubernetes');
    expect(audit.sectionsDetected.contactEmail).toBe(true);
    expect(audit.sectionsDetected.quantifiedImpact).toBe(true);
    expect(audit.jobComparison).toBeTruthy();
    expect(audit.jobComparison.jobTitle).toBe(sampleJob.Title);
  });
});

