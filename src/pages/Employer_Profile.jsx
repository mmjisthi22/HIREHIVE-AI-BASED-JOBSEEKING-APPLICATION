import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  MapPin,
  Globe,
  Building2,
  Users,
  Calendar,
  ExternalLink,
  Edit,
  Briefcase,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../contexts/useAuth';
import { supabase, supabaseConfigError } from '../supabaseClient';
import { safeExternalUrl, formatDate } from '../utils/sanitize';
import LoadingSpinner from '../components/LoadingSpinner';

function Employer_Profile() {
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
        .from('Employers')
        .select('*')
        .eq('User_id', user.id)
        .maybeSingle();

      if (profileErr) throw profileErr;
      setProfileData(profile || null);
    } catch (err) {
      console.error('Error loading employer profile:', err);
      setError('Unable to load your company profile right now.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadProfileData();
  }, [loadProfileData]);

  const safeWebsiteHref = useMemo(
    () => safeExternalUrl(profileData?.Website),
    [profileData?.Website]
  );

  if (loading) {
    return <LoadingSpinner fullScreen message="Loading company profile..." />;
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
          <Building2 size={40} className="mx-auto mb-3 text-gray-300" />
          <h1 className="text-2xl font-bold text-gray-900 mb-2">No Company Profile Found</h1>
          <p className="text-sm text-gray-600 mb-6">
            Set up your company profile to start posting jobs and reviewing applicants.
          </p>
          <Link
            to="/custom-profile-employee"
            className="inline-flex items-center justify-center bg-[#87ED82] text-gray-900 px-6 py-2.5 rounded-lg border border-gray-900 hover:bg-gray-900 hover:text-white transition-colors font-semibold text-sm"
          >
            Create Company Profile
          </Link>
        </div>
      </div>
    );
  }

  const companyDescription =
    profileData.Description || profileData.About_us || 'No company description provided.';

  return (
    <div className="min-h-[calc(100vh-4rem)] w-full bg-gray-50 py-6 sm:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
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
          {profileData.Cover ? (
            <img
              src={profileData.Cover}
              alt={`${profileData.CompanyName} cover`}
              className="w-full h-44 sm:h-52 object-cover opacity-80"
            />
          ) : (
            <div className="w-full h-44 sm:h-52 bg-gradient-to-r from-gray-900 via-gray-800 to-green-950" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
          <div className="absolute bottom-5 left-5 right-5 text-white">
            <h1 className="text-2xl sm:text-3xl font-bold leading-tight">
              {profileData.CompanyName}
            </h1>
            <p className="text-sm sm:text-base text-gray-200 mt-1">Company Profile</p>
          </div>
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column */}
          <div className="lg:col-span-2 space-y-6">
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
              <div className="flex flex-col sm:flex-row items-start gap-4">
                <div className="w-16 h-16 border-2 border-[#87ED82] rounded-xl overflow-hidden bg-gray-50 flex items-center justify-center shrink-0">
                  {profileData.Logo ? (
                    <img
                      src={profileData.Logo}
                      alt={`${profileData.CompanyName} logo`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Building2 size={28} className="text-gray-400" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mb-2">
                    <h2 className="text-xl font-bold text-gray-900">{profileData.CompanyName}</h2>
                    {safeWebsiteHref && (
                      <a
                        href={safeWebsiteHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-green-700 hover:text-green-900 text-sm font-medium"
                      >
                        <Globe size={15} />
                        Visit Website
                        <ExternalLink size={13} />
                      </a>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mb-4 text-sm text-gray-600">
                    {profileData.Industry && (
                      <span className="inline-flex items-center gap-1.5">
                        <Building2 size={15} className="text-gray-400" />
                        {profileData.Industry}
                      </span>
                    )}
                    {profileData.Location && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin size={15} className="text-gray-400" />
                        {profileData.Location}
                      </span>
                    )}
                  </div>

                  <p className="text-gray-700 text-sm sm:text-base leading-relaxed border-t border-gray-100 pt-4 whitespace-pre-line">
                    {companyDescription}
                  </p>
                </div>
              </div>
            </section>

            {profileData.About_us && profileData.About_us !== profileData.Description && (
              <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
                <h2 className="text-lg font-bold text-gray-900 pb-3 mb-4 border-b border-gray-100 flex items-center gap-2">
                  <Users size={19} className="text-green-700" />
                  About Us
                </h2>
                <p className="text-gray-700 text-sm sm:text-base leading-relaxed whitespace-pre-line">
                  {profileData.About_us}
                </p>
              </section>
            )}

            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
              <h2 className="text-lg font-bold text-gray-900 pb-3 mb-4 border-b border-gray-100">
                Company Details
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {profileData.Industry && (
                  <div className="flex items-center gap-3.5 p-3.5 bg-gray-50 rounded-lg border border-gray-100">
                    <div className="p-2.5 bg-green-100 rounded-lg shrink-0">
                      <Building2 size={20} className="text-green-700" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs text-gray-500">Industry</div>
                      <div className="text-sm font-semibold text-gray-900 truncate">
                        {profileData.Industry}
                      </div>
                    </div>
                  </div>
                )}

                {profileData.Location && (
                  <div className="flex items-center gap-3.5 p-3.5 bg-gray-50 rounded-lg border border-gray-100">
                    <div className="p-2.5 bg-green-100 rounded-lg shrink-0">
                      <MapPin size={20} className="text-green-700" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs text-gray-500">Location</div>
                      <div className="text-sm font-semibold text-gray-900 truncate">
                        {profileData.Location}
                      </div>
                    </div>
                  </div>
                )}

                {safeWebsiteHref && (
                  <div className="flex items-center gap-3.5 p-3.5 bg-gray-50 rounded-lg border border-gray-100">
                    <div className="p-2.5 bg-green-100 rounded-lg shrink-0">
                      <Globe size={20} className="text-green-700" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs text-gray-500">Website</div>
                      <a
                        href={safeWebsiteHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-green-700 hover:text-green-900 font-semibold text-sm inline-flex items-center gap-1"
                      >
                        Visit Website
                        <ExternalLink size={12} />
                      </a>
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-3.5 p-3.5 bg-gray-50 rounded-lg border border-gray-100">
                  <div className="p-2.5 bg-green-100 rounded-lg shrink-0">
                    <Calendar size={20} className="text-green-700" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs text-gray-500">Profile Created</div>
                    <div className="text-sm font-semibold text-gray-900">
                      {formatDate(profileData.created_at, {}, 'N/A')}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* Right Column */}
          <div className="space-y-6">
            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
              <h2 className="text-base font-bold text-gray-900 pb-3 mb-4 border-b border-gray-100">
                Quick Actions
              </h2>
              <div className="space-y-3">
                <Link
                  to="/custom-profile-employee"
                  className="w-full bg-[#87ED82] text-gray-900 py-2.5 px-4 rounded-lg border border-gray-900 hover:bg-gray-900 hover:text-white transition-colors font-semibold text-sm flex items-center justify-center gap-2"
                >
                  <Edit size={16} />
                  Edit Company Profile
                </Link>
                <Link
                  to="/job-management"
                  className="w-full bg-gray-900 text-white py-2.5 px-4 rounded-lg hover:bg-green-700 transition-colors font-semibold text-sm flex items-center justify-center gap-2"
                >
                  <Briefcase size={16} />
                  Manage Job Postings
                </Link>
                <Link
                  to="/applicants-management"
                  className="w-full bg-white text-gray-900 py-2.5 px-4 rounded-lg border border-gray-300 hover:border-gray-900 transition-colors font-medium text-sm flex items-center justify-center gap-2"
                >
                  <Users size={16} />
                  Review Applicants
                </Link>
              </div>
            </section>

            <section className="bg-white rounded-xl p-5 sm:p-6 border border-gray-200">
              <h2 className="text-base font-bold text-gray-900 pb-3 mb-4 border-b border-gray-100">
                Profile Status
              </h2>
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">Status</span>
                  <span className="inline-flex items-center gap-1.5 text-green-700 font-semibold">
                    <span className="w-2 h-2 bg-green-600 rounded-full" />
                    Active
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">Last Updated</span>
                  <span className="text-gray-900 font-medium">
                    {formatDate(profileData.updated_at, {}, 'N/A')}
                  </span>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Employer_Profile;
