import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Mail,
  Phone,
  Briefcase,
  GraduationCap,
  Award,
  User,
  Calendar,
  FileText,
  Languages,
  ExternalLink,
  AlertCircle,
  RefreshCw,
  Globe,
  FolderGit2,
  Download,
} from 'lucide-react';
import { useAuth } from '../contexts/useAuth';
import { isAppwriteConfigured, appwriteConfigError } from '../lib/appwrite';
import {
  getJobSeekerFullProfile,
  calculateProfileCompletion,
  getFileDownloadUrl,
} from '../services/appwriteDb';
import { safeExternalUrl, formatDate } from '../utils/sanitize';
import LoadingSpinner from '../components/LoadingSpinner';

function Job_Seeker_Profile() {
  const { user } = useAuth();
  const [profileData, setProfileData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadProfileData = useCallback(async () => {
    if (!user) return;
    if (!isAppwriteConfigured) {
      setError(appwriteConfigError || 'Appwrite database is not configured.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const profile = await getJobSeekerFullProfile(user.id);
      setProfileData(profile || null);
    } catch (err) {
      console.error('Error loading job seeker profile:', err);
      setError('Unable to load your profile right now.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadProfileData();
  }, [loadProfileData]);

  if (loading) {
    return <LoadingSpinner fullScreen message="Loading your profile..." />;
  }

  if (error) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-gray-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-red-200 p-8 text-center">
          <AlertCircle size={36} className="text-red-500 mx-auto mb-3" />
          <p className="text-sm text-gray-700 mb-4">{error}</p>
          <button
            type="button"
            onClick={loadProfileData}
            className="inline-flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-lg text-sm font-medium"
          >
            <RefreshCw size={15} />
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!profileData) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-gray-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-gray-200 p-8 text-center">
          <User size={40} className="mx-auto mb-3 text-gray-300" />
          <h1 className="text-2xl font-bold text-gray-900 mb-2">No Profile Found</h1>
          <p className="text-sm text-gray-600 mb-6">
            Complete your professional profile to unlock one-click applications and AI job matching.
          </p>
          <Link
            to="/custom-profile"
            className="inline-flex items-center justify-center bg-[#2D8A68] text-white px-6 py-2.5 rounded-lg hover:bg-[#237154] transition-colors font-semibold text-sm"
          >
            Create Profile
          </Link>
        </div>
      </div>
    );
  }

  const safeCvLink = safeExternalUrl(profileData.cv_link);
  const safeCoverLink = safeExternalUrl(profileData.cover_link);
  const safePortfolio = safeExternalUrl(profileData.portfolio_url);
  const safeGithub = safeExternalUrl(profileData.github_url);
  const safeLinkedin = safeExternalUrl(profileData.linkedin_url);
  const completion = calculateProfileCompletion(profileData);

  return (
    <div className="min-h-[calc(100vh-4rem)] w-full bg-[#F8F9FA] py-6 sm:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Back Button */}
        <div className="mb-5">
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-white rounded-lg border border-gray-200 hover:border-gray-900 transition-colors text-gray-700 hover:text-gray-900 text-sm font-medium"
          >
            <ArrowLeft size={16} />
            Back to Home
          </Link>
        </div>

        {/* Hero Banner */}
        <div className="relative rounded-2xl overflow-hidden shadow-xs mb-6 sm:mb-8 border border-gray-200 bg-gray-900">
          {profileData.background_photo ? (
            <img
              src={profileData.background_photo}
              alt="Profile cover"
              className="w-full h-44 sm:h-52 object-cover opacity-80"
            />
          ) : (
            <div className="w-full h-44 sm:h-52 bg-gradient-to-r from-gray-900 via-gray-800 to-green-950" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
          <div className="absolute bottom-5 left-5 right-5 text-white">
            <h1 className="text-2xl sm:text-3xl font-bold leading-tight">
              {profileData.full_name || 'Your Name'}
            </h1>
            <p className="text-sm sm:text-base text-gray-200 mt-1">Job Seeker Profile</p>
          </div>
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column */}
          <div className="lg:col-span-2 space-y-6">
            {/* Overview */}
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
              <div className="flex flex-col sm:flex-row items-start gap-4">
                <div className="w-16 h-16 border-2 border-[#2D8A68] rounded-full overflow-hidden bg-[#EDF7F2] flex items-center justify-center shrink-0">
                  {profileData.profile_photo ? (
                    <img
                      src={profileData.profile_photo}
                      alt={profileData.full_name || 'Profile photo'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User size={28} className="text-gray-400" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <h2 className="text-xl font-bold text-gray-900 mb-2">
                    {profileData.full_name || 'Your Name'}
                  </h2>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 mb-4 text-sm text-gray-600">
                    <span className="inline-flex items-center gap-1.5 break-all">
                      <Mail size={15} className="text-gray-400 shrink-0" />
                      {profileData.email}
                    </span>
                    {profileData.phone_number && (
                      <span className="inline-flex items-center gap-1.5">
                        <Phone size={15} className="text-gray-400 shrink-0" />
                        {profileData.phone_number}
                      </span>
                    )}
                  </div>

                  <p className="text-gray-700 text-sm sm:text-base leading-relaxed border-t border-gray-100 pt-4 whitespace-pre-line">
                    {profileData.professional_bio || 'No professional bio provided yet.'}
                  </p>
                </div>
              </div>
            </section>

            {/* Skills */}
            {(profileData.skills.length > 0 || profileData.soft_skills?.length > 0) && (
              <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200 space-y-4">
                <h2 className="text-lg sm:text-xl font-bold text-gray-900 pb-3 border-b border-gray-100 flex items-center gap-2">
                  <Award size={20} className="text-[#2D8A68]" />
                  Skills &amp; Expertise
                </h2>
                {profileData.skills.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {profileData.skills.map((skill, index) => (
                      <span
                        key={`${skill}-${index}`}
                        className="bg-[#EDF7F2] text-[#2D8A68] px-3 py-1.5 rounded-lg font-medium text-xs sm:text-sm border border-[#BCE0D0]"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                )}
                {profileData.soft_skills?.length > 0 && (
                  <div>
                    <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                      Soft Skills
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {profileData.soft_skills.map((skill, index) => (
                        <span
                          key={`${skill}-${index}`}
                          className="bg-gray-100 text-gray-800 px-3 py-1 rounded-lg text-xs font-medium"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {profileData.certifications?.length > 0 && (
                  <div>
                    <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                      Certifications
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {profileData.certifications.map((cert, index) => (
                        <span
                          key={`${cert}-${index}`}
                          className="bg-amber-50 text-amber-900 border border-amber-200 px-3 py-1 rounded-lg text-xs font-medium"
                        >
                          {cert}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* Projects */}
            {profileData.projects?.length > 0 && (
              <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
                <h2 className="text-lg sm:text-xl font-bold text-gray-900 pb-3 mb-4 border-b border-gray-100 flex items-center gap-2">
                  <FolderGit2 size={20} className="text-[#2D8A68]" />
                  Featured Projects
                </h2>
                <div className="space-y-4">
                  {profileData.projects.map((proj, idx) => {
                    const projUrl = safeExternalUrl(proj.url);
                    return (
                      <div key={proj.id || idx} className="p-4 rounded-xl bg-gray-50 border border-gray-100">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm sm:text-base font-semibold text-gray-900">{proj.title}</h3>
                          {projUrl && (
                            <a
                              href={projUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2B80E3] hover:underline"
                            >
                              View
                              <ExternalLink size={12} />
                            </a>
                          )}
                        </div>
                        {proj.description && (
                          <p className="text-xs sm:text-sm text-gray-600 mt-1.5 leading-relaxed">
                            {proj.description}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Work Experience */}
            {profileData.workExperience.length > 0 && (
              <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
                <h2 className="text-lg sm:text-xl font-bold text-gray-900 pb-3 mb-5 border-b border-gray-100 flex items-center gap-2">
                  <Briefcase size={20} className="text-[#2D8A68]" />
                  Work Experience
                </h2>
                <div className="space-y-6">
                  {profileData.workExperience.map((exp) => (
                    <div key={exp.id} className="border-l-4 border-[#2D8A68] pl-4">
                      <h3 className="text-base sm:text-lg font-semibold text-gray-900">
                        {exp.role}
                      </h3>
                      <p className="text-sm text-gray-600 font-medium">{exp.company}</p>
                      <div className="flex items-center gap-1.5 text-xs text-gray-500 mt-1 mb-2">
                        <Calendar size={13} />
                        <span>
                          {formatDate(exp.from, {}, 'Start date')} &ndash;{' '}
                          {exp.to ? formatDate(exp.to) : 'Present'}
                        </span>
                      </div>
                      {exp.description && (
                        <p className="text-gray-700 text-sm leading-relaxed whitespace-pre-line">
                          {exp.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Education */}
            {profileData.education.length > 0 && (
              <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
                <h2 className="text-lg sm:text-xl font-bold text-gray-900 pb-3 mb-5 border-b border-gray-100 flex items-center gap-2">
                  <GraduationCap size={20} className="text-[#2D8A68]" />
                  Education &amp; Qualifications
                </h2>
                <div className="space-y-6">
                  {profileData.education.map((edu) => (
                    <div key={edu.id} className="border-l-4 border-[#2D8A68] pl-4">
                      <h3 className="text-base sm:text-lg font-semibold text-gray-900">
                        {edu.title}
                      </h3>
                      <p className="text-sm text-gray-600 font-medium">{edu.university}</p>
                      <div className="flex items-center gap-1.5 text-xs text-gray-500 mt-1 mb-2">
                        <Calendar size={13} />
                        <span>
                          {formatDate(edu.from, {}, 'Start date')} &ndash;{' '}
                          {edu.to ? formatDate(edu.to) : 'Present'}
                        </span>
                      </div>
                      {edu.description && (
                        <p className="text-gray-700 text-sm leading-relaxed whitespace-pre-line">
                          {edu.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Right Column */}
          <div className="space-y-6">
            {/* Edit Profile CTA & Strength */}
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200 space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-gray-600">Profile Strength</span>
                <span className="text-[#2D8A68]">{completion.percentage}%</span>
              </div>
              <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className="h-2 bg-[#2D8A68] rounded-full"
                  style={{ width: `${completion.percentage}%` }}
                />
              </div>
              <Link
                to="/custom-profile"
                className="w-full bg-[#2D8A68] text-white py-2.5 px-4 rounded-lg hover:bg-[#237154] transition-colors font-semibold text-sm flex items-center justify-center gap-2"
              >
                <User size={16} />
                Edit Profile
              </Link>
              {(profileData.preferred_role || profileData.preferred_location) && (
                <div className="pt-2 border-t border-gray-100 text-xs text-gray-600 space-y-1">
                  {profileData.preferred_role && (
                    <div><strong>Target Role:</strong> {profileData.preferred_role}</div>
                  )}
                  {profileData.preferred_location && (
                    <div><strong>Preferred Location:</strong> {profileData.preferred_location}</div>
                  )}
                </div>
              )}
            </section>

            {/* Online Links */}
            {(safePortfolio || safeGithub || safeLinkedin) && (
              <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
                <h2 className="text-base font-bold text-gray-900 pb-3 mb-3 border-b border-gray-100 flex items-center gap-2">
                  <Globe size={17} className="text-[#2D8A68]" />
                  Online Presence
                </h2>
                <div className="space-y-2 text-sm">
                  {safePortfolio && (
                    <a
                      href={safePortfolio}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-2.5 rounded-lg bg-gray-50 hover:bg-[#EDF7F2] text-gray-800 hover:text-[#2D8A68] transition-colors"
                    >
                      <span>Portfolio</span>
                      <ExternalLink size={14} />
                    </a>
                  )}
                  {safeGithub && (
                    <a
                      href={safeGithub}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-2.5 rounded-lg bg-gray-50 hover:bg-[#EDF7F2] text-gray-800 hover:text-[#2D8A68] transition-colors"
                    >
                      <span>GitHub</span>
                      <ExternalLink size={14} />
                    </a>
                  )}
                  {safeLinkedin && (
                    <a
                      href={safeLinkedin}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-2.5 rounded-lg bg-gray-50 hover:bg-[#EDF7F2] text-gray-800 hover:text-[#2D8A68] transition-colors"
                    >
                      <span>LinkedIn</span>
                      <ExternalLink size={14} />
                    </a>
                  )}
                </div>
              </section>
            )}

            {/* Languages */}
            {profileData.languages.length > 0 && (
              <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
                <h2 className="text-base font-bold text-gray-900 pb-3 mb-4 border-b border-gray-100 flex items-center gap-2">
                  <Languages size={18} className="text-[#2D8A68]" />
                  Languages
                </h2>
                <div className="space-y-2.5">
                  {profileData.languages.map((language, index) => (
                    <div
                      key={`${language}-${index}`}
                      className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-100"
                    >
                      <span className="text-gray-900 font-medium text-sm">{language}</span>
                      <span className="text-[#2D8A68] text-xs font-semibold">Proficient</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Documents */}
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
              <h2 className="text-base font-bold text-gray-900 pb-3 mb-4 border-b border-gray-100 flex items-center gap-2">
                <FileText size={18} className="text-[#2D8A68]" />
                Documents
              </h2>
              <div className="space-y-3">
                {safeCvLink && (
                  <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200 gap-2">
                    <a
                      href={safeCvLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 min-w-0 flex-1 hover:text-[#2D8A68]"
                    >
                      <FileText size={19} className="text-[#2D8A68] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-gray-900 font-medium text-sm truncate">
                          Curriculum Vitae
                        </div>
                        <div className="text-gray-500 text-xs">View CV Document</div>
                      </div>
                    </a>
                    {profileData.cv_file_id && (
                      <a
                        href={getFileDownloadUrl(profileData.cv_file_id)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Download CV"
                        aria-label="Download CV"
                        className="p-1.5 text-[#2D8A68] hover:bg-white rounded-lg shrink-0"
                      >
                        <Download size={15} />
                      </a>
                    )}
                  </div>
                )}

                {safeCoverLink && (
                  <a
                    href={safeCoverLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200 hover:border-green-400 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText size={19} className="text-[#2D8A68] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-gray-900 font-medium text-sm truncate">
                          Cover Letter
                        </div>
                        <div className="text-gray-500 text-xs">Open Cover Letter</div>
                      </div>
                    </div>
                    <ExternalLink size={15} className="text-[#2D8A68] shrink-0" />
                  </a>
                )}

                {!safeCvLink && !safeCoverLink && (
                  <p className="text-sm text-gray-500 text-center py-3">
                    No CV or cover letter uploaded yet.
                  </p>
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Job_Seeker_Profile;
