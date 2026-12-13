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
} from 'lucide-react';
import { useAuth } from '../contexts/useAuth';
import { supabase, supabaseConfigError } from '../supabaseClient';
import { normalizeStringArray, safeExternalUrl, formatDate } from '../utils/sanitize';
import LoadingSpinner from '../components/LoadingSpinner';

function Job_Seeker_Profile() {
  const { user } = useAuth();
  const [profileData, setProfileData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadProfileData = useCallback(async () => {
    if (!user) return;
    if (!supabase) {
      setError(supabaseConfigError || 'Database connection is not configured.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data: profile, error: profileErr } = await supabase
        .from('Job_Seekers')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      if (profileErr) throw profileErr;

      if (!profile) {
        setProfileData(null);
        return;
      }

      const [{ data: workExp }, { data: education }] = await Promise.all([
        supabase.from('Work_Experience').select('*').eq('job_seeker_id', profile.id),
        supabase.from('Education').select('*').eq('job_seeker_id', profile.id),
      ]);

      setProfileData({
        ...profile,
        skills: normalizeStringArray(profile.skills),
        languages: normalizeStringArray(profile.languages),
        workExperience: workExp || [],
        education: education || [],
      });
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
            className="inline-flex items-center justify-center bg-[#87ED82] text-gray-900 px-6 py-2.5 rounded-lg border border-gray-900 hover:bg-gray-900 hover:text-white transition-colors font-semibold text-sm"
          >
            Create Profile
          </Link>
        </div>
      </div>
    );
  }

  const safeCvLink = safeExternalUrl(profileData.cv_link);
  const safeCoverLink = safeExternalUrl(profileData.cover_link);

  return (
    <div className="min-h-[calc(100vh-4rem)] w-full bg-gray-50 py-6 sm:py-8">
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
                <div className="w-16 h-16 border-2 border-[#87ED82] rounded-full overflow-hidden bg-gray-100 flex items-center justify-center shrink-0">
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
            {profileData.skills.length > 0 && (
              <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
                <h2 className="text-lg sm:text-xl font-bold text-gray-900 pb-3 mb-4 border-b border-gray-100 flex items-center gap-2">
                  <Award size={20} className="text-green-700" />
                  Skills &amp; Expertise
                </h2>
                <div className="flex flex-wrap gap-2.5">
                  {profileData.skills.map((skill, index) => (
                    <span
                      key={`${skill}-${index}`}
                      className="bg-green-50 text-green-900 px-3.5 py-1.5 rounded-lg font-medium text-sm border border-green-200"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </section>
            )}

            {/* Work Experience */}
            {profileData.workExperience.length > 0 && (
              <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
                <h2 className="text-lg sm:text-xl font-bold text-gray-900 pb-3 mb-5 border-b border-gray-100 flex items-center gap-2">
                  <Briefcase size={20} className="text-green-700" />
                  Work Experience
                </h2>
                <div className="space-y-6">
                  {profileData.workExperience.map((exp) => (
                    <div key={exp.id} className="border-l-4 border-[#87ED82] pl-4">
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
                  <GraduationCap size={20} className="text-green-700" />
                  Education &amp; Qualifications
                </h2>
                <div className="space-y-6">
                  {profileData.education.map((edu) => (
                    <div key={edu.id} className="border-l-4 border-[#87ED82] pl-4">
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
            {/* Edit Profile CTA */}
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200 text-center">
              <Link
                to="/custom-profile"
                className="w-full bg-[#87ED82] text-gray-900 py-2.5 px-4 rounded-lg border border-gray-900 hover:bg-gray-900 hover:text-white transition-colors font-semibold text-sm flex items-center justify-center gap-2"
              >
                <User size={16} />
                Edit Profile
              </Link>
              <p className="text-gray-500 text-xs mt-2.5">
                Update your skills, work history, photos, and documents.
              </p>
            </section>

            {/* Languages */}
            {profileData.languages.length > 0 && (
              <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
                <h2 className="text-base font-bold text-gray-900 pb-3 mb-4 border-b border-gray-100 flex items-center gap-2">
                  <Languages size={18} className="text-green-700" />
                  Languages
                </h2>
                <div className="space-y-2.5">
                  {profileData.languages.map((language, index) => (
                    <div
                      key={`${language}-${index}`}
                      className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-100"
                    >
                      <span className="text-gray-900 font-medium text-sm">{language}</span>
                      <span className="text-green-700 text-xs font-semibold">Proficient</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Documents */}
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
              <h2 className="text-base font-bold text-gray-900 pb-3 mb-4 border-b border-gray-100 flex items-center gap-2">
                <FileText size={18} className="text-green-700" />
                Documents
              </h2>
              <div className="space-y-3">
                {safeCvLink && (
                  <a
                    href={safeCvLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200 hover:border-green-400 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText size={19} className="text-green-700 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-gray-900 font-medium text-sm truncate">
                          Curriculum Vitae
                        </div>
                        <div className="text-gray-500 text-xs">Open CV Document</div>
                      </div>
                    </div>
                    <ExternalLink size={15} className="text-green-700 shrink-0" />
                  </a>
                )}

                {safeCoverLink && (
                  <a
                    href={safeCoverLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200 hover:border-green-400 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText size={19} className="text-green-700 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-gray-900 font-medium text-sm truncate">
                          Cover Letter
                        </div>
                        <div className="text-gray-500 text-xs">Open Cover Letter</div>
                      </div>
                    </div>
                    <ExternalLink size={15} className="text-green-700 shrink-0" />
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
