import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Wallet,
  Timer,
  CalendarClock,
  Building2,
  MapPin,
  Search,
  Filter,
  X,
  UserCheck,
  Loader2,
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { supabase, supabaseConfigError } from '../supabaseClient';
import { useAuth } from '../contexts/useAuth';
import { useToast } from '../contexts/useToast';
import { useEligibilityCheck } from '../hooks/useEligibilityCheck';
import { formatDate } from '../utils/sanitize';
import LoadingSpinner from '../components/LoadingSpinner';

const getScoreStyle = (percent) => {
  if (percent >= 80) return { bar: 'bg-green-600', text: 'text-green-700', badge: 'bg-green-100 text-green-800', label: 'Excellent Fit' };
  if (percent >= 60) return { bar: 'bg-emerald-500', text: 'text-emerald-700', badge: 'bg-emerald-100 text-emerald-800', label: 'Good Fit' };
  if (percent >= 40) return { bar: 'bg-amber-500', text: 'text-amber-700', badge: 'bg-amber-100 text-amber-800', label: 'Moderate Fit' };
  return { bar: 'bg-red-500', text: 'text-red-700', badge: 'bg-red-100 text-red-800', label: 'Developing Fit' };
};

const EligibilityResultCard = ({ result, onDismiss }) => {
  const style = getScoreStyle(result.percentage);

  return (
    <div className="mt-4 p-4 bg-green-50/70 rounded-xl border border-green-200">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <span className="text-sm font-semibold text-gray-900 flex items-center gap-2">
          <Sparkles size={16} className="text-green-700" />
          AI Eligibility Analysis
          <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${style.badge}`}>
            {style.label}
          </span>
        </span>
        <div className="flex items-center gap-2">
          <span className={`text-lg font-bold ${style.text}`}>{result.percentage}%</span>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Hide eligibility result"
            className="text-gray-400 hover:text-gray-700 p-1 rounded"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      <div className="w-full bg-gray-200 rounded-full h-2.5 mb-2.5 overflow-hidden">
        <div
          className={`h-2.5 rounded-full transition-all duration-700 ${style.bar}`}
          style={{ width: `${result.percentage}%` }}
        />
      </div>

      <p className="text-sm text-gray-700 leading-relaxed">{result.description}</p>

      {(result.matchedSkills?.length > 0 || result.missingSkills?.length > 0) && (
        <div className="mt-3 pt-3 border-t border-green-200/80 flex flex-wrap gap-1.5">
          {result.matchedSkills?.slice(0, 4).map((skill) => (
            <span
              key={`match-${skill}`}
              className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-md bg-green-100 text-green-800 font-medium"
            >
              <CheckCircle2 size={12} />
              {skill}
            </span>
          ))}
          {result.missingSkills?.slice(0, 3).map((skill) => (
            <span
              key={`gap-${skill}`}
              className="inline-flex items-center text-xs px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 font-medium"
            >
              Gap: {skill}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

function FindJobs() {
  const { user } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('search') || '';

  const {
    eligibilityLoading,
    eligibilityResults,
    checkEligibility,
    clearEligibilityResult,
  } = useEligibilityCheck();

  const [jobs, setJobs] = useState([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [fetchError, setFetchError] = useState(null);

  const [searchValue, setSearchValue] = useState(initialQuery);
  const [appliedSearch, setAppliedSearch] = useState(initialQuery);
  const [searchOpen, setSearchOpen] = useState(false);

  const [titleFilter, setTitleFilter] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [companyFilter, setCompanyFilter] = useState('');
  const [selectedExp, setSelectedExp] = useState('');
  const [selectedJobType, setSelectedJobType] = useState('');

  const [desktopFiltersOpen, setDesktopFiltersOpen] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const searchBoxRef = useRef(null);

  // Sync URL query param if navigated from Home search / industry links
  useEffect(() => {
    const q = searchParams.get('search') || '';
    setSearchValue(q);
    setAppliedSearch(q);
  }, [searchParams]);

  // Fetch all active jobs once (with Employer CompanyName, Logo, Location)
  const loadJobs = async () => {
    if (!supabase) {
      setFetchError(supabaseConfigError || 'Database connection is not configured.');
      setLoadingJobs(false);
      return;
    }

    setLoadingJobs(true);
    setFetchError(null);

    try {
      const { data, error } = await supabase
        .from('Jobs')
        .select(`
          JobID,
          Title,
          Description,
          SalaryRange,
          JobType,
          Requirements,
          ExperienceLevel,
          ApplicationDeadline,
          Status,
          EducationReq,
          Details,
          PostedAt,
          Employers!inner(CompanyName, Logo, Location, Industry)
        `)
        .eq('Status', 'Active')
        .order('PostedAt', { ascending: false });

      if (error) throw error;

      const formatted = (data || []).map((job) => ({
        ...job,
        CompanyName: job.Employers?.CompanyName || 'Unknown Company',
        Logo: job.Employers?.Logo || '',
        Location: job.Employers?.Location || '',
        Industry: job.Employers?.Industry || '',
      }));

      setJobs(formatted);
    } catch (error) {
      console.error('Error fetching active jobs:', error);
      setFetchError('Unable to load job listings right now. Please check your connection and retry.');
      setJobs([]);
    } finally {
      setLoadingJobs(false);
    }
  };

  useEffect(() => {
    loadJobs();
  }, []);

  // Close autocomplete dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Derive filter dropdown options in memory (eliminating 2 redundant DB queries)
  const experienceLevels = useMemo(
    () => [...new Set(jobs.map((j) => j.ExperienceLevel).filter(Boolean))].sort(),
    [jobs]
  );

  const jobTypes = useMemo(
    () => [...new Set(jobs.map((j) => j.JobType).filter(Boolean))].sort(),
    [jobs]
  );

  const allJobTitles = useMemo(
    () => [...new Set(jobs.map((j) => j.Title).filter(Boolean))],
    [jobs]
  );

  const searchSuggestions = useMemo(() => {
    const q = searchValue.trim().toLowerCase();
    if (!q) return [];
    return allJobTitles.filter((t) => t.toLowerCase().includes(q)).slice(0, 6);
  }, [allJobTitles, searchValue]);

  const activeFilterCount = [
    titleFilter,
    locationFilter,
    companyFilter,
    selectedExp,
    selectedJobType,
    appliedSearch,
  ].filter(Boolean).length;

  const filteredJobs = useMemo(() => {
    const q = appliedSearch.trim().toLowerCase();
    const tFilter = titleFilter.trim().toLowerCase();
    const lFilter = locationFilter.trim().toLowerCase();
    const cFilter = companyFilter.trim().toLowerCase();

    return jobs.filter((job) => {
      if (q) {
        const haystack = [
          job.Title,
          job.CompanyName,
          job.Description,
          job.Requirements,
          job.Location,
          job.Industry,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      if (tFilter && !job.Title?.toLowerCase().includes(tFilter)) return false;
      if (lFilter && !job.Location?.toLowerCase().includes(lFilter)) return false;
      if (cFilter && !job.CompanyName?.toLowerCase().includes(cFilter)) return false;
      if (selectedExp && job.ExperienceLevel !== selectedExp) return false;
      if (selectedJobType && job.JobType !== selectedJobType) return false;

      return job.Status === 'Active';
    });
  }, [jobs, appliedSearch, titleFilter, locationFilter, companyFilter, selectedExp, selectedJobType]);

  const handleSearchSubmit = (e) => {
    e?.preventDefault();
    const trimmed = searchValue.trim();
    setAppliedSearch(trimmed);
    setSearchOpen(false);
    if (trimmed) {
      setSearchParams({ search: trimmed });
    } else {
      setSearchParams({});
    }
  };

  const clearFilters = () => {
    setTitleFilter('');
    setLocationFilter('');
    setCompanyFilter('');
    setSelectedExp('');
    setSelectedJobType('');
    setSearchValue('');
    setAppliedSearch('');
    setSearchParams({});
  };

  const handleCheckEligibility = async (job) => {
    if (!user || user.role !== 'jobseeker') {
      toast.info('Please sign in as a job seeker to use AI eligibility scoring.');
      return;
    }

    try {
      await checkEligibility(job.JobID, user.id, job);
    } catch (error) {
      toast.error(error.message || 'Eligibility check failed. Please ensure your profile is complete.');
    }
  };

  const renderFilterFields = () => (
    <div className="space-y-4">
      <div>
        <label htmlFor="filter-title" className="block text-xs font-semibold text-gray-700 uppercase tracking-wide mb-1.5">
          Job Title
        </label>
        <input
          id="filter-title"
          type="text"
          value={titleFilter}
          onChange={(e) => setTitleFilter(e.target.value)}
          className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 outline-none focus:border-gray-900 focus:ring-2 focus:ring-green-200 transition-colors"
          placeholder="e.g. Frontend Developer"
        />
      </div>

      <div>
        <label htmlFor="filter-location" className="block text-xs font-semibold text-gray-700 uppercase tracking-wide mb-1.5">
          Location
        </label>
        <input
          id="filter-location"
          type="text"
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value)}
          className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 outline-none focus:border-gray-900 focus:ring-2 focus:ring-green-200 transition-colors"
          placeholder="e.g. Colombo, Remote"
        />
      </div>

      <div>
        <label htmlFor="filter-company" className="block text-xs font-semibold text-gray-700 uppercase tracking-wide mb-1.5">
          Company
        </label>
        <input
          id="filter-company"
          type="text"
          value={companyFilter}
          onChange={(e) => setCompanyFilter(e.target.value)}
          className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 outline-none focus:border-gray-900 focus:ring-2 focus:ring-green-200 transition-colors"
          placeholder="e.g. TechCorp"
        />
      </div>

      <div>
        <label htmlFor="filter-exp" className="block text-xs font-semibold text-gray-700 uppercase tracking-wide mb-1.5">
          Experience Level
        </label>
        <select
          id="filter-exp"
          value={selectedExp}
          onChange={(e) => setSelectedExp(e.target.value)}
          className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white outline-none focus:border-gray-900 focus:ring-2 focus:ring-green-200 transition-colors"
        >
          <option value="">All levels</option>
          {experienceLevels.map((exp) => (
            <option key={exp} value={exp}>
              {exp}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="filter-type" className="block text-xs font-semibold text-gray-700 uppercase tracking-wide mb-1.5">
          Job Type
        </label>
        <select
          id="filter-type"
          value={selectedJobType}
          onChange={(e) => setSelectedJobType(e.target.value)}
          className="w-full h-10 px-3 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white outline-none focus:border-gray-900 focus:ring-2 focus:ring-green-200 transition-colors"
        >
          <option value="">All types</option>
          {jobTypes.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </div>

      <div className="pt-2 border-t border-gray-200">
        <button
          type="button"
          onClick={clearFilters}
          className="w-full h-10 rounded-lg bg-gray-900 text-white text-sm font-medium hover:bg-gray-800 transition-colors"
        >
          Clear All Filters
        </button>
      </div>
    </div>
  );

  return (
    <div className="w-full min-h-[calc(100vh-4rem)] bg-gray-50 flex flex-col">
      {/* Top Search & Filter Toolbar */}
      <div className="bg-white border-b border-gray-200 py-4 sticky top-16 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {/* Desktop Filter Toggle */}
          <button
            type="button"
            onClick={() => setDesktopFiltersOpen((prev) => !prev)}
            className="hidden lg:inline-flex items-center justify-center gap-2 h-11 px-4 bg-white text-gray-900 border border-gray-300 rounded-lg hover:border-gray-900 transition-colors text-sm font-medium shrink-0"
          >
            {desktopFiltersOpen ? <X size={16} /> : <Filter size={16} />}
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="bg-[#87ED82] text-gray-900 text-xs font-bold px-2 py-0.5 rounded-full">
                {activeFilterCount}
              </span>
            )}
          </button>

          {/* Search Input with Suggestions */}
          <div ref={searchBoxRef} className="relative flex-1">
            <form
              onSubmit={handleSearchSubmit}
              className="flex items-center h-11 rounded-lg bg-white border border-gray-300 focus-within:border-gray-900 px-1.5 gap-1.5 transition-colors"
            >
              <Search size={18} className="text-gray-400 ml-2 shrink-0" />
              <input
                type="text"
                name="search-bar"
                placeholder="Search by job title, skills, company, or location..."
                value={searchValue}
                onChange={(e) => {
                  setSearchValue(e.target.value);
                  setSearchOpen(true);
                }}
                className="outline-none w-full text-sm text-gray-900 placeholder:text-gray-400 px-1.5"
                autoComplete="off"
              />
              {searchValue && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchValue('');
                    setAppliedSearch('');
                    setSearchParams({});
                  }}
                  aria-label="Clear search"
                  className="p-1.5 text-gray-400 hover:text-gray-700"
                >
                  <X size={15} />
                </button>
              )}
              <button
                type="submit"
                className="h-8 px-4 bg-[#87ED82] text-gray-900 border border-gray-900 text-xs sm:text-sm font-semibold rounded-md hover:bg-gray-900 hover:text-white transition-colors shrink-0"
              >
                Search
              </button>
            </form>

            {searchOpen && searchSuggestions.length > 0 && (
              <ul className="absolute top-full left-0 right-0 bg-white border border-gray-200 rounded-lg mt-1 max-h-56 overflow-auto shadow-lg z-40">
                {searchSuggestions.map((suggestion) => (
                  <li key={suggestion}>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchValue(suggestion);
                        setAppliedSearch(suggestion);
                        setSearchParams({ search: suggestion });
                        setSearchOpen(false);
                      }}
                      className="w-full text-left px-3.5 py-2.5 text-sm text-gray-800 hover:bg-green-50 border-b border-gray-100 last:border-b-0 transition-colors"
                    >
                      {suggestion}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Mobile/Tablet Filter Drawer Trigger */}
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="lg:hidden inline-flex items-center justify-center gap-2 h-11 px-4 bg-white text-gray-900 border border-gray-300 rounded-lg hover:border-gray-900 transition-colors text-sm font-medium shrink-0"
          >
            <Filter size={16} />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="bg-[#87ED82] text-gray-900 text-xs font-bold px-2 py-0.5 rounded-full">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Main Content Container */}
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex-1 flex items-start gap-6">
        {/* Desktop Collapsible Sidebar */}
        {desktopFiltersOpen && (
          <aside className="hidden lg:block w-72 shrink-0 sticky top-36 bg-white rounded-xl border border-gray-200 p-5 shadow-2xs">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-900">Filters</h2>
              {activeFilterCount > 0 && (
                <span className="text-xs font-medium text-green-700 bg-green-50 px-2 py-0.5 rounded-full">
                  {activeFilterCount} active
                </span>
              )}
            </div>
            {renderFilterFields()}
          </aside>
        )}

        {/* Mobile/Tablet Slide-Over Filter Drawer */}
        {mobileFiltersOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true">
            <div
              className="fixed inset-0 bg-black/50"
              onClick={() => setMobileFiltersOpen(false)}
              aria-hidden="true"
            />
            <div className="relative w-full max-w-xs bg-white h-full overflow-y-auto p-5 shadow-xl z-10 flex flex-col">
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-gray-200">
                <h2 className="text-lg font-bold text-gray-900">Filter Jobs</h2>
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  aria-label="Close filters"
                  className="p-1.5 text-gray-500 hover:text-gray-900 rounded-lg"
                >
                  <X size={20} />
                </button>
              </div>
              <div className="flex-1">{renderFilterFields()}</div>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="mt-4 w-full h-10 rounded-lg bg-[#87ED82] text-gray-900 border border-gray-900 font-semibold text-sm"
              >
                Show {filteredJobs.length} Job{filteredJobs.length === 1 ? '' : 's'}
              </button>
            </div>
          </div>
        )}

        {/* Job Results Feed */}
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Browse Open Jobs</h1>
              <p className="text-sm text-gray-600 mt-0.5">
                {loadingJobs
                  ? 'Fetching active opportunities...'
                  : `${filteredJobs.length} active position${filteredJobs.length === 1 ? '' : 's'} available`}
              </p>
            </div>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-sm font-medium text-green-700 hover:text-green-900 underline-offset-2 hover:underline"
              >
                Reset filters
              </button>
            )}
          </div>

          {loadingJobs ? (
            <LoadingSpinner message="Loading job listings..." />
          ) : fetchError ? (
            <div className="bg-white rounded-xl border border-red-200 p-8 text-center">
              <AlertCircle size={36} className="text-red-500 mx-auto mb-3" />
              <h2 className="text-lg font-semibold text-gray-900 mb-1">
                Could not load jobs
              </h2>
              <p className="text-sm text-gray-600 mb-5 max-w-md mx-auto">{fetchError}</p>
              <button
                type="button"
                onClick={loadJobs}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors"
              >
                <RefreshCw size={15} />
                Retry
              </button>
            </div>
          ) : filteredJobs.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 p-8 sm:p-12 text-center">
              <Building2 size={40} className="text-gray-300 mx-auto mb-3" />
              <h2 className="text-lg font-semibold text-gray-900 mb-1">No matching jobs found</h2>
              <p className="text-sm text-gray-600 mb-5 max-w-md mx-auto">
                {jobs.length === 0
                  ? 'There are currently no active job postings available. Please check back soon.'
                  : 'Try broadening your search terms or clearing some active filters.'}
              </p>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center px-5 py-2.5 bg-[#87ED82] text-gray-900 border border-gray-900 rounded-lg text-sm font-semibold hover:bg-gray-900 hover:text-white transition-colors"
                >
                  Clear Filters
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredJobs.map((job) => (
                <article
                  key={job.JobID}
                  className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6 hover:border-green-400 hover:shadow-md transition-all"
                >
                  <div className="flex flex-col sm:flex-row items-start gap-4 sm:gap-5">
                    {/* Company Logo */}
                    <div className="w-16 h-16 sm:w-20 sm:h-20 border border-gray-200 rounded-xl flex items-center justify-center bg-gray-50 overflow-hidden shrink-0">
                      {job.Logo ? (
                        <img
                          src={job.Logo}
                          alt={`${job.CompanyName} logo`}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Building2 size={28} className="text-gray-400" />
                      )}
                    </div>

                    {/* Details */}
                    <div className="flex-1 min-w-0 w-full">
                      <div className="mb-3">
                        <Link
                          to={`/jobs/${job.JobID}`}
                          className="text-lg sm:text-xl font-bold text-gray-900 hover:text-green-700 transition-colors line-clamp-2"
                        >
                          {job.Title}
                        </Link>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-600 mt-1">
                          <span className="inline-flex items-center gap-1.5 font-medium text-gray-700">
                            <Building2 size={15} className="text-gray-400" />
                            {job.CompanyName}
                          </span>
                          {job.Location && (
                            <span className="inline-flex items-center gap-1.5">
                              <MapPin size={15} className="text-gray-400" />
                              {job.Location}
                            </span>
                          )}
                        </div>
                        <p className="text-gray-600 text-sm mt-2.5 line-clamp-2 leading-relaxed">
                          {job.Description || 'No description available.'}
                        </p>
                      </div>

                      {/* Metadata Grid */}
                      <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-2 xl:grid-cols-4 gap-3 pt-4 border-t border-gray-100">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 bg-green-50 rounded-lg flex items-center justify-center shrink-0">
                            <Wallet size={15} className="text-green-700" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[11px] text-gray-500">Salary</div>
                            <div className="text-xs sm:text-sm font-semibold text-gray-900 truncate">
                              {job.SalaryRange || 'Not specified'}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 bg-green-50 rounded-lg flex items-center justify-center shrink-0">
                            <Timer size={15} className="text-green-700" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[11px] text-gray-500">Job Type</div>
                            <div className="text-xs sm:text-sm font-semibold text-gray-900 truncate">
                              {job.JobType || 'Not specified'}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 bg-green-50 rounded-lg flex items-center justify-center shrink-0">
                            <Building2 size={15} className="text-green-700" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[11px] text-gray-500">Experience</div>
                            <div className="text-xs sm:text-sm font-semibold text-gray-900 truncate">
                              {job.ExperienceLevel || 'Not specified'}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 bg-green-50 rounded-lg flex items-center justify-center shrink-0">
                            <CalendarClock size={15} className="text-green-700" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[11px] text-gray-500">Deadline</div>
                            <div className="text-xs sm:text-sm font-semibold text-gray-900 truncate">
                              {formatDate(job.ApplicationDeadline, {}, 'No deadline')}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="mt-5 pt-4 border-t border-gray-100 flex flex-col sm:flex-row gap-3">
                        <Link
                          to={`/jobs/${job.JobID}`}
                          className="flex-1 inline-flex items-center justify-center bg-[#87ED82] text-gray-900 px-5 py-2.5 rounded-lg border border-gray-900 hover:bg-gray-900 hover:text-white transition-colors font-semibold text-sm"
                        >
                          View Details
                        </Link>

                        {user?.role === 'jobseeker' && (
                          <button
                            type="button"
                            onClick={() => handleCheckEligibility(job)}
                            disabled={eligibilityLoading[job.JobID]}
                            className="flex-1 inline-flex items-center justify-center gap-2 bg-gray-900 text-white px-5 py-2.5 rounded-lg hover:bg-green-700 transition-colors font-medium text-sm disabled:opacity-60 disabled:cursor-not-allowed"
                          >
                            {eligibilityLoading[job.JobID] ? (
                              <>
                                <Loader2 size={16} className="animate-spin" />
                                Analyzing Match...
                              </>
                            ) : (
                              <>
                                <UserCheck size={16} />
                                Check AI Eligibility
                              </>
                            )}
                          </button>
                        )}
                      </div>

                      {eligibilityResults[job.JobID] && (
                        <EligibilityResultCard
                          result={eligibilityResults[job.JobID]}
                          onDismiss={() => clearEligibilityResult(job.JobID)}
                        />
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default FindJobs;
