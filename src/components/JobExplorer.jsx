import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  MapPin,
  X,
  ChevronDown,
  ChevronUp,
  Heart,
  Clock,
  CircleDollarSign,
  Send,
  Filter,
  Sparkles,
  Loader2,
  Check,
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  Building2,
} from 'lucide-react';
import { isAppwriteConfigured, appwriteConfigError } from '../lib/appwrite';
import {
  listActiveJobsWithEmployers,
  getJobSeekerByUserId,
  listApplicationsByJobSeeker,
  submitJobApplication,
  listSavedJobsByUser,
  saveJobForUser,
  unsaveJobForUser,
} from '../services/appwriteDb';
import { useAuth } from '../contexts/useAuth';
import { useToast } from '../contexts/useToast';
import { useEligibilityCheck } from '../hooks/useEligibilityCheck';
import {
  formatRelativePostedTime,
  sanitizeHtml,
  formatDate,
} from '../utils/sanitize';
import LoadingSpinner from './LoadingSpinner';

const SAVED_JOBS_STORAGE_KEY = 'hirehive_saved_jobs';
const SEARCH_HISTORY_STORAGE_KEY = 'hirehive_search_history';

const DEFAULT_JOB_TYPES = ['Full-Time', 'Part-Time', 'Intern', 'Contract'];
const WORK_TYPES = ['On-site', 'Remote', 'Hybrid'];
const SALARY_THRESHOLDS = [
  { label: 'Any Salary', min: 0 },
  { label: 'LKR 50,000+', min: 50000 },
  { label: 'LKR 100,000+', min: 100000 },
  { label: 'LKR 200,000+', min: 200000 },
  { label: 'LKR 350,000+', min: 350000 },
];

const extractMinSalary = (salaryRange) => {
  if (!salaryRange || typeof salaryRange !== 'string') return 0;
  const firstPart = salaryRange.split('-')[0] || salaryRange;
  const numeric = parseFloat(firstPart.replace(/[^0-9.]/g, ''));
  return Number.isNaN(numeric) ? 0 : numeric;
};

const loadStoredArray = (key, fallback = []) => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
};

const CompanyLogoBadge = ({ logo, name, size = 'md' }) => {
  const dims =
    size === 'lg'
      ? 'w-16 h-16 rounded-2xl text-xl'
      : 'w-11 h-11 rounded-xl text-sm';

  const initials = (name || 'HH')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  return (
    <div
      className={`${dims} border border-gray-100 bg-[#EDF7F2] text-[#2D8A68] font-bold flex items-center justify-center overflow-hidden shrink-0 shadow-2xs`}
    >
      {logo ? (
        <img src={logo} alt={`${name} logo`} loading="lazy" className="w-full h-full object-cover" />
      ) : (
        <span>{initials || <Building2 size={18} />}</span>
      )}
    </div>
  );
};

const FilterCheckbox = ({ label, checked, onChange }) => (
  <label className="flex items-center gap-2.5 py-1 cursor-pointer select-none group">
    <span
      className={`w-4 h-4 rounded flex items-center justify-center border transition-colors shrink-0 ${
        checked
          ? 'bg-[#EDF7F2] border-[#2D8A68] text-[#2D8A68]'
          : 'bg-white border-gray-300 group-hover:border-[#2D8A68]/60'
      }`}
    >
      {checked && <Check size={11} strokeWidth={3} />}
    </span>
    <input type="checkbox" checked={checked} onChange={onChange} className="sr-only" />
    <span className={`text-xs ${checked ? 'text-gray-900 font-medium' : 'text-gray-600'}`}>
      {label}
    </span>
  </label>
);

const AccordionSection = ({ title, open, onToggle, children }) => (
  <div className="py-3.5 px-4">
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="w-full flex items-center justify-between text-left text-xs font-semibold text-gray-900 hover:text-[#2D8A68] transition-colors"
    >
      <span>{title}</span>
      {open ? (
        <ChevronUp size={15} className="text-gray-400" />
      ) : (
        <ChevronDown size={15} className="text-gray-400" />
      )}
    </button>
    {open && <div className="mt-3">{children}</div>}
  </div>
);

function JobExplorer({ syncUrl = false }) {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const {
    eligibilityLoading,
    eligibilityResults,
    checkEligibility,
  } = useEligibilityCheck();

  const [jobs, setJobs] = useState([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [fetchError, setFetchError] = useState(null);

  // Search inputs (Keyword + Location matching reference header)
  const [keywordInput, setKeywordInput] = useState(syncUrl ? searchParams.get('search') || '' : '');
  const [locationInput, setLocationInput] = useState(syncUrl ? searchParams.get('location') || '' : '');
  const [appliedKeyword, setAppliedKeyword] = useState(syncUrl ? searchParams.get('search') || '' : '');
  const [appliedLocation, setAppliedLocation] = useState(syncUrl ? searchParams.get('location') || '' : '');

  // Filter states
  const [showBy, setShowBy] = useState('New Jobs'); // 'New Jobs' | 'Most Suitable' | 'Saved'
  const [sortBy, setSortBy] = useState('newest'); // 'newest' | 'salary-desc' | 'title-asc'
  const [selectedJobTypes, setSelectedJobTypes] = useState([]);
  const [selectedWorkTypes, setSelectedWorkTypes] = useState([]);
  const [selectedExperiences, setSelectedExperiences] = useState([]);
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [minSalary, setMinSalary] = useState(0);
  const [companyFilter, setCompanyFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 8;

  // Accordion open state (matching reference screenshot defaults)
  const [openSections, setOpenSections] = useState({
    showBy: true,
    category: false,
    location: false,
    salary: false,
    jobType: true,
    experience: false,
    workType: true,
    company: false,
  });

  // Saved jobs & search history persisted locally
  const [savedJobIds, setSavedJobIds] = useState(() => loadStoredArray(SAVED_JOBS_STORAGE_KEY, []));
  const [searchHistory, setSearchHistory] = useState(() =>
    loadStoredArray(SEARCH_HISTORY_STORAGE_KEY, [
      { keyword: 'UX Designer', location: '' },
      { keyword: 'Software Engineer', location: '' },
    ])
  );

  // Selected job for the right-hand preview panel & mobile modal
  const [selectedJobId, setSelectedJobId] = useState(null);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Inline application state for selected job
  const [appliedJobIds, setAppliedJobIds] = useState(new Set());
  const [applyingJobId, setApplyingJobId] = useState(null);

  useEffect(() => {
    if (!syncUrl) return;
    const q = searchParams.get('search') || '';
    const loc = searchParams.get('location') || '';
    setKeywordInput(q);
    setAppliedKeyword(q);
    setLocationInput(loc);
    setAppliedLocation(loc);
  }, [syncUrl, searchParams]);

  // Fetch active jobs once from Appwrite TablesDB
  const loadJobs = useCallback(async () => {
    if (!isAppwriteConfigured) {
      setFetchError(appwriteConfigError || 'Appwrite database is not configured.');
      setLoadingJobs(false);
      return;
    }

    setLoadingJobs(true);
    setFetchError(null);
    try {
      const formatted = await listActiveJobsWithEmployers(100);
      setJobs(formatted);
    } catch (err) {
      console.error('Error loading jobs:', err);
      setFetchError('Unable to load active jobs right now. Please check your Appwrite tables and connection.');
      setJobs([]);
    } finally {
      setLoadingJobs(false);
    }
  }, []);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  // Debounced live keyword/location filtering (300ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setAppliedKeyword(keywordInput.trim());
      setAppliedLocation(locationInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [keywordInput, locationInput]);

  // Sync saved jobs with Appwrite `saved_jobs` table when signed in
  useEffect(() => {
    if (!user || !isAppwriteConfigured) return undefined;
    let active = true;
    listSavedJobsByUser(user.id)
      .then((rows) => {
        if (!active) return;
        const dbIds = rows.map((r) => String(r.jobId));
        setSavedJobIds(dbIds);
        try {
          localStorage.setItem(SAVED_JOBS_STORAGE_KEY, JSON.stringify(dbIds));
        } catch {
          // Ignore storage quota errors
        }
      })
      .catch((err) => console.warn('Could not sync saved jobs from Appwrite:', err?.message || err));
    return () => {
      active = false;
    };
  }, [user]);

  // Load user's already-applied (non-withdrawn) job IDs once for accurate "Apply Now" / "Applied" button state
  useEffect(() => {
    if (!user || user.role !== 'jobseeker' || !isAppwriteConfigured) {
      setAppliedJobIds(new Set());
      return;
    }

    let active = true;
    const fetchAppliedIds = async () => {
      try {
        const seeker = await getJobSeekerByUserId(user.id);
        if (!seeker || !active) return;

        const { applications } = await listApplicationsByJobSeeker(seeker.id);
        if (active && applications) {
          setAppliedJobIds(
            new Set(
              applications
                .filter((a) => a.Status !== 'Withdrawn')
                .map((a) => String(a.Job_id))
            )
          );
        }
      } catch (err) {
        console.error('Error checking applied jobs:', err);
      }
    };

    fetchAppliedIds();
    return () => {
      active = false;
    };
  }, [user]);

  const toggleSection = (key) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleArrayValue = (setter, value) => {
    setter((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value]
    );
  };

  const toggleSaveJob = async (jobId, e) => {
    e?.stopPropagation();
    const key = String(jobId);
    const exists = savedJobIds.includes(key);
    const next = exists ? savedJobIds.filter((id) => id !== key) : [...savedJobIds, key];

    setSavedJobIds(next);
    try {
      localStorage.setItem(SAVED_JOBS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }

    if (user && isAppwriteConfigured) {
      try {
        if (exists) {
          await unsaveJobForUser(user.id, key);
        } else {
          await saveJobForUser(user.id, key);
        }
      } catch (err) {
        console.error('Appwrite saved_jobs sync error:', err);
        toast.error('Unable to sync saved job to your account.');
        setSavedJobIds(savedJobIds);
        return;
      }
    }

    toast.info(exists ? 'Removed from saved jobs.' : 'Job saved to your shortlist.');
  };

  const recordSearchHistory = (keyword, location) => {
    const cleanKeyword = keyword.trim();
    const cleanLocation = location.trim();
    if (!cleanKeyword && !cleanLocation) return;

    setSearchHistory((prev) => {
      const filtered = prev.filter(
        (item) =>
          !(
            item.keyword.toLowerCase() === cleanKeyword.toLowerCase() &&
            item.location.toLowerCase() === cleanLocation.toLowerCase()
          )
      );
      const next = [{ keyword: cleanKeyword || 'All Roles', location: cleanLocation }, ...filtered].slice(0, 3);
      try {
        localStorage.setItem(SEARCH_HISTORY_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const handleSearchSubmit = (e) => {
    e?.preventDefault();
    const kw = keywordInput.trim();
    const loc = locationInput.trim();
    setAppliedKeyword(kw);
    setAppliedLocation(loc);
    recordSearchHistory(kw, loc);

    if (syncUrl) {
      const params = {};
      if (kw) params.search = kw;
      if (loc) params.location = loc;
      setSearchParams(params);
    }
  };

  const applyHistoryItem = (item) => {
    const kw = item.keyword === 'All Roles' ? '' : item.keyword;
    const loc = item.location || '';
    setKeywordInput(kw);
    setLocationInput(loc);
    setAppliedKeyword(kw);
    setAppliedLocation(loc);
    if (syncUrl) {
      const params = {};
      if (kw) params.search = kw;
      if (loc) params.location = loc;
      setSearchParams(params);
    }
  };

  const countMatchesForHistory = useCallback(
    (item) => {
      const kw = (item.keyword === 'All Roles' ? '' : item.keyword).toLowerCase();
      const loc = (item.location || '').toLowerCase();
      return jobs.filter((job) => {
        const kwOk =
          !kw ||
          `${job.Title} ${job.Description} ${job.Requirements} ${job.CompanyName}`
            .toLowerCase()
            .includes(kw);
        const locOk = !loc || (job.Location || '').toLowerCase().includes(loc);
        return kwOk && locOk;
      }).length;
    },
    [jobs]
  );

  // Derived filter options
  const availableJobTypes = useMemo(() => {
    const set = new Set(DEFAULT_JOB_TYPES);
    jobs.forEach((j) => {
      if (j.JobType) set.add(j.JobType);
    });
    return [...set];
  }, [jobs]);

  const availableExperiences = useMemo(
    () => [...new Set(jobs.map((j) => j.ExperienceLevel).filter(Boolean))].sort(),
    [jobs]
  );

  const availableLocations = useMemo(
    () =>
      [...new Set(jobs.map((j) => j.Location).filter((l) => l && l !== 'Location not specified'))]
        .slice(0, 8),
    [jobs]
  );

  const availableCategories = useMemo(
    () => [...new Set(jobs.map((j) => j.Category).filter(Boolean))].sort(),
    [jobs]
  );

  // Filter & sort jobs
  const filteredJobs = useMemo(() => {
    const kw = appliedKeyword.trim().toLowerCase();
    const loc = appliedLocation.trim().toLowerCase();
    const comp = companyFilter.trim().toLowerCase();

    const list = jobs.filter((job) => {
      if (showBy === 'Saved' && !savedJobIds.includes(String(job.JobID))) return false;

      if (kw) {
        const hay = `${job.Title} ${job.CompanyName} ${job.Description} ${job.Requirements} ${job.PreferredSkills || ''} ${job.Category || ''} ${job.Industry}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }

      if (loc && !(job.Location || '').toLowerCase().includes(loc)) return false;
      if (comp && !(job.CompanyName || '').toLowerCase().includes(comp)) return false;

      if (
        selectedCategories.length > 0 &&
        !selectedCategories.includes(job.Category)
      ) {
        return false;
      }

      if (
        selectedJobTypes.length > 0 &&
        !selectedJobTypes.some((t) => (job.JobType || '').toLowerCase() === t.toLowerCase())
      ) {
        return false;
      }

      if (selectedWorkTypes.length > 0 && !selectedWorkTypes.includes(job.WorkType)) {
        return false;
      }

      if (selectedExperiences.length > 0 && !selectedExperiences.includes(job.ExperienceLevel)) {
        return false;
      }

      if (minSalary > 0 && extractMinSalary(job.SalaryRange) < minSalary) {
        return false;
      }

      return true;
    });

    if (showBy === 'Most Suitable') {
      return [...list].sort((a, b) => {
        const scoreA = eligibilityResults[a.JobID]?.percentage ?? extractMinSalary(a.SalaryRange);
        const scoreB = eligibilityResults[b.JobID]?.percentage ?? extractMinSalary(b.SalaryRange);
        return scoreB - scoreA;
      });
    }

    if (sortBy === 'salary-desc') {
      return [...list].sort((a, b) => extractMinSalary(b.SalaryRange) - extractMinSalary(a.SalaryRange));
    }
    if (sortBy === 'title-asc') {
      return [...list].sort((a, b) => (a.Title || '').localeCompare(b.Title || ''));
    }

    return [...list].sort((a, b) => new Date(b.PostedAt || 0) - new Date(a.PostedAt || 0));
  }, [
    jobs,
    showBy,
    sortBy,
    savedJobIds,
    appliedKeyword,
    appliedLocation,
    companyFilter,
    selectedCategories,
    selectedJobTypes,
    selectedWorkTypes,
    selectedExperiences,
    minSalary,
    eligibilityResults,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredJobs.length / PAGE_SIZE));
  const paginatedJobs = useMemo(() => {
    const safePage = Math.min(currentPage, totalPages);
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredJobs.slice(start, start + PAGE_SIZE);
  }, [filteredJobs, currentPage, totalPages]);

  // Reset pagination whenever filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [
    showBy,
    sortBy,
    appliedKeyword,
    appliedLocation,
    companyFilter,
    selectedCategories,
    selectedJobTypes,
    selectedWorkTypes,
    selectedExperiences,
    minSalary,
  ]);

  // Keep selected job synced to filtered list
  useEffect(() => {
    if (filteredJobs.length === 0) {
      setSelectedJobId(null);
      return;
    }
    const stillVisible = filteredJobs.some((j) => String(j.JobID) === String(selectedJobId));
    if (!stillVisible) {
      setSelectedJobId(filteredJobs[0].JobID);
    }
  }, [filteredJobs, selectedJobId]);

  const selectedJob = useMemo(
    () => filteredJobs.find((j) => String(j.JobID) === String(selectedJobId)) || null,
    [filteredJobs, selectedJobId]
  );

  // Active removable chips (matching the exact chip strip in the screenshot!)
  const activeChips = useMemo(() => {
    const chips = [];
    if (showBy) {
      chips.push({
        id: `showBy-${showBy}`,
        label: showBy,
        onRemove: () => setShowBy('New Jobs'),
        removable: showBy !== 'New Jobs',
      });
    }
    if (appliedKeyword) {
      chips.push({
        id: `kw-${appliedKeyword}`,
        label: appliedKeyword,
        onRemove: () => {
          setKeywordInput('');
          setAppliedKeyword('');
        },
        removable: true,
      });
    }
    if (appliedLocation) {
      chips.push({
        id: `loc-${appliedLocation}`,
        label: appliedLocation,
        onRemove: () => {
          setLocationInput('');
          setAppliedLocation('');
        },
        removable: true,
      });
    }
    selectedJobTypes.forEach((t) =>
      chips.push({
        id: `jt-${t}`,
        label: t,
        onRemove: () => toggleArrayValue(setSelectedJobTypes, t),
        removable: true,
      })
    );
    selectedWorkTypes.forEach((w) =>
      chips.push({
        id: `wt-${w}`,
        label: w,
        onRemove: () => toggleArrayValue(setSelectedWorkTypes, w),
        removable: true,
      })
    );
    selectedExperiences.forEach((ex) =>
      chips.push({
        id: `exp-${ex}`,
        label: ex,
        onRemove: () => toggleArrayValue(setSelectedExperiences, ex),
        removable: true,
      })
    );
    if (minSalary > 0) {
      chips.push({
        id: `sal-${minSalary}`,
        label: `Min LKR ${minSalary.toLocaleString()}`,
        onRemove: () => setMinSalary(0),
        removable: true,
      });
    }
    selectedCategories.forEach((cat) =>
      chips.push({
        id: `cat-${cat}`,
        label: cat,
        onRemove: () => toggleArrayValue(setSelectedCategories, cat),
        removable: true,
      })
    );
    if (companyFilter) {
      chips.push({
        id: `comp-${companyFilter}`,
        label: companyFilter,
        onRemove: () => setCompanyFilter(''),
        removable: true,
      });
    }
    return chips;
  }, [
    showBy,
    appliedKeyword,
    appliedLocation,
    selectedJobTypes,
    selectedWorkTypes,
    selectedExperiences,
    selectedCategories,
    minSalary,
    companyFilter,
  ]);

  const handleDeleteAllFilters = () => {
    setShowBy('New Jobs');
    setSortBy('newest');
    setKeywordInput('');
    setLocationInput('');
    setAppliedKeyword('');
    setAppliedLocation('');
    setSelectedCategories([]);
    setSelectedJobTypes([]);
    setSelectedWorkTypes([]);
    setSelectedExperiences([]);
    setMinSalary(0);
    setCompanyFilter('');
    if (syncUrl) setSearchParams({});
  };

  // Inline Apply Now action inside the Right Detail Panel
  const handleQuickApply = async (job) => {
    if (!job) return;
    if (!user) {
      toast.info('Please sign in as a job seeker to apply.');
      navigate('/login');
      return;
    }
    if (user.role !== 'jobseeker') {
      toast.info('Only job seeker accounts can submit applications.');
      return;
    }
    if (appliedJobIds.has(String(job.JobID))) return;

    setApplyingJobId(job.JobID);
    try {
      const seeker = await getJobSeekerByUserId(user.id);
      if (!seeker) {
        toast.warning('Please complete your job seeker profile before applying.');
        navigate('/custom-profile');
        return;
      }

      const result = await submitJobApplication({
        jobSeekerId: seeker.id,
        jobSeekerUserId: user.id,
        employerId: job.EmployerID,
        jobId: job.JobID,
        jobTitle: job.Title,
        companyName: job.CompanyName,
        applicantName: seeker.full_name || user.full_name || 'A candidate',
      });

      if (result.alreadyApplied) {
        setAppliedJobIds((prev) => new Set([...prev, String(job.JobID)]));
        toast.info('You have already applied for this role.');
        return;
      }

      setAppliedJobIds((prev) => new Set([...prev, String(job.JobID)]));
      toast.success(`Application submitted for ${job.Title}!`);
    } catch (err) {
      console.error('Quick apply failed:', err);
      toast.error(err.message || 'Unable to submit application right now.');
    } finally {
      setApplyingJobId(null);
    }
  };

  const handleRunEligibility = async (job) => {
    if (!user || user.role !== 'jobseeker') {
      toast.info('Sign in as a job seeker to check your AI match score.');
      return;
    }
    try {
      await checkEligibility(job.JobID, user.id, job);
    } catch (err) {
      toast.error(err.message || 'Unable to analyze eligibility right now.');
    }
  };

  const renderSidebarContent = () => (
    <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-200">
      {/* Show By */}
      <AccordionSection
        title="Show By"
        open={openSections.showBy}
        onToggle={() => toggleSection('showBy')}
      >
        <div className="flex flex-wrap gap-2">
          {['New Jobs', 'Most Suitable', 'Saved'].map((mode) => {
            const active = showBy === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => setShowBy(mode)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#E7F5EE] text-[#2D8A68] font-semibold border border-[#BCE0D0]'
                    : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                }`}
              >
                {mode}
                {mode === 'Saved' && savedJobIds.length > 0 ? ` (${savedJobIds.length})` : ''}
              </button>
            );
          })}
        </div>
      </AccordionSection>

      {/* Job Category */}
      {availableCategories.length > 0 && (
        <AccordionSection
          title="Job Category"
          open={openSections.category}
          onToggle={() => toggleSection('category')}
        >
          <div className="space-y-0.5">
            {availableCategories.map((cat) => (
              <FilterCheckbox
                key={cat}
                label={cat}
                checked={selectedCategories.includes(cat)}
                onChange={() => toggleArrayValue(setSelectedCategories, cat)}
              />
            ))}
          </div>
        </AccordionSection>
      )}

      {/* Location */}
      <AccordionSection
        title="Location"
        open={openSections.location}
        onToggle={() => toggleSection('location')}
      >
        <div className="space-y-2">
          <input
            type="text"
            value={locationInput}
            onChange={(e) => {
              setLocationInput(e.target.value);
              setAppliedLocation(e.target.value);
            }}
            placeholder="Filter location..."
            className="w-full h-9 px-2.5 text-xs border border-gray-200 rounded-lg focus:border-[#2D8A68] focus:outline-none"
          />
          {availableLocations.length > 0 && (
            <div className="space-y-0.5 pt-1">
              {availableLocations.map((loc) => (
                <FilterCheckbox
                  key={loc}
                  label={loc}
                  checked={appliedLocation.toLowerCase() === loc.toLowerCase()}
                  onChange={() => {
                    const next = appliedLocation.toLowerCase() === loc.toLowerCase() ? '' : loc;
                    setLocationInput(next);
                    setAppliedLocation(next);
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </AccordionSection>

      {/* Salary */}
      <AccordionSection
        title="Salary"
        open={openSections.salary}
        onToggle={() => toggleSection('salary')}
      >
        <div className="space-y-1">
          {SALARY_THRESHOLDS.map((item) => (
            <label
              key={item.min}
              className="flex items-center gap-2 py-1 text-xs cursor-pointer text-gray-700"
            >
              <input
                type="radio"
                name="salary-min"
                checked={minSalary === item.min}
                onChange={() => setMinSalary(item.min)}
                className="accent-[#2D8A68]"
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>
      </AccordionSection>

      {/* Job Type */}
      <AccordionSection
        title="Job Type"
        open={openSections.jobType}
        onToggle={() => toggleSection('jobType')}
      >
        <div className="space-y-1">
          {availableJobTypes.map((type) => (
            <FilterCheckbox
              key={type}
              label={type}
              checked={selectedJobTypes.includes(type)}
              onChange={() => toggleArrayValue(setSelectedJobTypes, type)}
            />
          ))}
        </div>
      </AccordionSection>

      {/* Experience */}
      <AccordionSection
        title="Experience"
        open={openSections.experience}
        onToggle={() => toggleSection('experience')}
      >
        {availableExperiences.length > 0 ? (
          <div className="space-y-1">
            {availableExperiences.map((exp) => (
              <FilterCheckbox
                key={exp}
                label={exp}
                checked={selectedExperiences.includes(exp)}
                onChange={() => toggleArrayValue(setSelectedExperiences, exp)}
              />
            ))}
          </div>
        ) : (
          <p className="text-xs text-gray-400">Levels appear when jobs load.</p>
        )}
      </AccordionSection>

      {/* Work Type */}
      <AccordionSection
        title="Work Type"
        open={openSections.workType}
        onToggle={() => toggleSection('workType')}
      >
        <div className="space-y-1">
          {WORK_TYPES.map((wt) => (
            <FilterCheckbox
              key={wt}
              label={wt}
              checked={selectedWorkTypes.includes(wt)}
              onChange={() => toggleArrayValue(setSelectedWorkTypes, wt)}
            />
          ))}
        </div>
      </AccordionSection>

      {/* Company */}
      <AccordionSection
        title="Company"
        open={openSections.company}
        onToggle={() => toggleSection('company')}
      >
        <input
          type="text"
          value={companyFilter}
          onChange={(e) => setCompanyFilter(e.target.value)}
          placeholder="Search company name..."
          className="w-full h-9 px-2.5 text-xs border border-gray-200 rounded-lg focus:border-[#2D8A68] focus:outline-none"
        />
      </AccordionSection>
    </div>
  );

  const renderDetailPanel = (job, isModal = false) => {
    if (!job) {
      return (
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center flex flex-col items-center justify-center min-h-[26rem]">
          <div className="w-12 h-12 rounded-2xl bg-[#EDF7F2] text-[#2D8A68] flex items-center justify-center mb-3">
            <Search size={22} />
          </div>
          <h3 className="text-sm font-bold text-gray-900 mb-1">Select a job to preview</h3>
          <p className="text-xs text-gray-500 max-w-xs">
            Click any job card in the list to inspect its full details, requirements, and AI match score.
          </p>
        </div>
      );
    }

    const isSaved = savedJobIds.includes(String(job.JobID));
    const hasApplied = appliedJobIds.has(String(job.JobID));
    const aiResult = eligibilityResults[job.JobID];
    const aiBusy = Boolean(eligibilityLoading[job.JobID]);

    const descriptionBullets = job.Description
      ? job.Description.split(/(?:\r?\n|\.\s+)/)
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

    const requirementBullets = job.Requirements
      ? job.Requirements.split(/(?:\r?\n|\.\s+)/)
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

    const sanitizedDetails = job.Details ? sanitizeHtml(job.Details) : '';

    return (
      <div
        className={`bg-white flex flex-col overflow-hidden ${
          isModal
            ? 'h-full rounded-2xl border border-gray-200 shadow-2xl'
            : 'rounded-xl border border-gray-200 sticky top-20 max-h-[calc(100vh-6rem)]'
        }`}
      >
        {/* Top Close Row (mobile modal only) */}
        {isModal && (
          <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100 shrink-0">
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
              Job Details
            </span>
            <button
              type="button"
              onClick={() => setMobileDetailOpen(false)}
              aria-label="Close job preview"
              className="p-1.5 text-gray-500 hover:text-gray-900 rounded-lg hover:bg-gray-100"
            >
              <X size={18} />
            </button>
          </div>
        )}

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto scrollbar-custom">
          {/* Centered Company Logo + Title + Blue Company Name (Exact Reference Match) */}
          <div className="px-6 pt-6 pb-5 text-center">
            <div className="flex justify-center">
              <CompanyLogoBadge logo={job.Logo} name={job.CompanyName} size="lg" />
            </div>
            <h2 className="text-lg font-bold text-gray-900 mt-3 leading-snug">{job.Title}</h2>
            <p className="text-sm font-medium text-[#2B80E3] mt-0.5">{job.CompanyName}</p>
          </div>

          {/* 2-Column Metadata Grid (Exact Reference Match) */}
          <div className="border-t border-gray-100 px-6 py-4 grid grid-cols-2 gap-x-4 gap-y-3.5">
            <div>
              <div className="text-[11px] text-gray-400 font-medium">Job Type</div>
              <div className="text-xs sm:text-sm font-semibold text-gray-900 mt-0.5">
                {job.JobType || 'Not specified'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-gray-400 font-medium">Work Type</div>
              <div className="text-xs sm:text-sm font-semibold text-gray-900 mt-0.5">
                {job.WorkType || 'On-site'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-gray-400 font-medium">Location</div>
              <div className="text-xs sm:text-sm font-semibold text-gray-900 mt-0.5">
                {job.Location}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-gray-400 font-medium">Experience</div>
              <div className="text-xs sm:text-sm font-semibold text-gray-900 mt-0.5">
                {job.ExperienceLevel || 'Not specified'}
              </div>
            </div>
            <div className="col-span-2">
              <div className="text-[11px] text-gray-400 font-medium">Salary</div>
              <div className="text-xs sm:text-sm font-bold text-gray-900 mt-0.5">
                {job.SalaryRange || 'Competitive / Negotiable'}
              </div>
            </div>
            {job.ApplicationDeadline && (
              <div className="col-span-2">
                <div className="text-[11px] text-gray-400 font-medium">Application Deadline</div>
                <div className="text-xs font-semibold text-gray-800 mt-0.5">
                  {formatDate(job.ApplicationDeadline)}
                </div>
              </div>
            )}
          </div>

          {/* Description & Requirements */}
          <div className="border-t border-gray-100 px-6 py-4 space-y-5">
            <div>
              <h3 className="text-sm font-bold text-gray-900 mb-2">Description</h3>
              {sanitizedDetails ? (
                <div
                  className="text-xs text-gray-600 leading-relaxed hh-rich-content break-words"
                  dangerouslySetInnerHTML={{ __html: sanitizedDetails }}
                />
              ) : descriptionBullets.length > 0 ? (
                <ul className="list-disc pl-4 space-y-1.5 text-xs text-gray-600 leading-relaxed">
                  {descriptionBullets.map((point, idx) => (
                    <li key={idx}>{point.endsWith('.') ? point : `${point}.`}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-gray-500">No description provided.</p>
              )}
            </div>

            <div>
              <h3 className="text-sm font-bold text-gray-900 mb-2">Requirements</h3>
              {requirementBullets.length > 0 ? (
                <ul className="list-disc pl-4 space-y-1.5 text-xs text-gray-600 leading-relaxed">
                  {requirementBullets.map((req, idx) => (
                    <li key={idx}>{req.endsWith('.') ? req : `${req}.`}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-gray-500">No specific requirements listed.</p>
              )}
            </div>

            {/* AI Eligibility Section inside Preview */}
            {user?.role === 'jobseeker' && (
              <div className="p-3.5 rounded-xl bg-[#EDF7F2] border border-[#BCE0D0]">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold text-[#2D8A68] inline-flex items-center gap-1.5">
                    <Sparkles size={14} />
                    AI Match Score
                  </span>
                  {aiResult && (
                    <span className="text-sm font-bold text-[#2D8A68]">
                      {aiResult.percentage}%
                    </span>
                  )}
                </div>

                {aiResult ? (
                  <div className="space-y-2">
                    <div className="w-full bg-white rounded-full h-2 overflow-hidden">
                      <div
                        className="h-2 rounded-full bg-[#2D8A68] transition-all duration-500"
                        style={{ width: `${aiResult.percentage}%` }}
                      />
                    </div>
                    <p className="text-xs text-gray-700 leading-relaxed">{aiResult.description}</p>
                    {aiResult.missingSkills?.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {aiResult.missingSkills.slice(0, 3).map((gap) => (
                          <span
                            key={gap}
                            className="text-[10px] font-medium px-2 py-0.5 rounded bg-white text-amber-800 border border-amber-200"
                          >
                            Gap: {gap}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleRunEligibility(job)}
                    disabled={aiBusy}
                    className="w-full py-2 px-3 bg-white text-[#2D8A68] border border-[#2D8A68]/50 rounded-lg text-xs font-semibold hover:bg-[#2D8A68] hover:text-white transition-colors inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                  >
                    {aiBusy ? (
                      <>
                        <Loader2 size={13} className="animate-spin" />
                        Analyzing profile...
                      </>
                    ) : (
                      <>
                        <Sparkles size={13} />
                        Check AI Eligibility
                      </>
                    )}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Sticky Action Bar (Exact Reference Match: Solid Green Apply Now + Heart + Send) */}
        <div className="border-t border-gray-100 p-4 bg-white flex items-center gap-2.5 shrink-0">
          {hasApplied ? (
            <button
              type="button"
              disabled
              className="flex-1 h-11 bg-[#EDF7F2] text-[#2D8A68] border border-[#BCE0D0] font-semibold text-sm rounded-lg flex items-center justify-center gap-1.5 cursor-not-allowed"
            >
              <CheckCircle2 size={16} />
              Applied
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleQuickApply(job)}
              disabled={applyingJobId === job.JobID}
              className="flex-1 h-11 bg-[#2D8A68] hover:bg-[#237154] text-white font-semibold text-sm rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {applyingJobId === job.JobID && <Loader2 size={15} className="animate-spin" />}
              {applyingJobId === job.JobID ? 'Applying...' : 'Apply Now'}
            </button>
          )}

          <button
            type="button"
            onClick={(e) => toggleSaveJob(job.JobID, e)}
            aria-label={isSaved ? 'Remove from saved jobs' : 'Save job'}
            title={isSaved ? 'Saved' : 'Save job'}
            className={`w-11 h-11 rounded-lg border flex items-center justify-center transition-colors shrink-0 ${
              isSaved
                ? 'border-[#E11D48]/30 bg-rose-50 text-[#E11D48]'
                : 'border-gray-200 text-gray-500 hover:border-[#E11D48] hover:text-[#E11D48]'
            }`}
          >
            <Heart size={18} className={isSaved ? 'fill-current' : ''} />
          </button>

          <Link
            to={`/jobs/${job.JobID}`}
            title="Open full job page"
            aria-label="Open full job details page"
            className="w-11 h-11 rounded-lg border border-gray-200 hover:border-[#2D8A68] text-[#2D8A68] hover:bg-[#EDF7F2] flex items-center justify-center transition-colors shrink-0"
          >
            <Send size={17} />
          </Link>
        </div>
      </div>
    );
  };

  return (
    <div className="w-full bg-[#F8F9FA]">
      {/* Sub-header: History + Dual Search Bar + Find Jobs Button (Exact Reference Match) */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Left: Search History */}
          <div className="flex items-center gap-4 sm:gap-6 overflow-x-auto pb-1 lg:pb-0 scrollbar-custom">
            <span className="text-sm sm:text-base font-bold text-gray-900 shrink-0">History</span>
            <div className="flex items-center gap-4 sm:gap-6">
              {searchHistory.slice(0, 2).map((item, idx) => {
                const count = countMatchesForHistory(item);
                return (
                  <button
                    key={`${item.keyword}-${item.location}-${idx}`}
                    type="button"
                    onClick={() => applyHistoryItem(item)}
                    className="text-left group shrink-0"
                  >
                    <div className="text-xs font-semibold text-gray-900 group-hover:text-[#2D8A68] transition-colors">
                      {item.keyword}
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="text-[11px] font-medium text-[#2B80E3]">
                        {item.location || 'All Locations'}
                      </span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E7F5EE] text-[#2D8A68]">
                        {count} {count === 1 ? 'Job' : 'New'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Dual Search Inputs + Find Jobs CTA */}
          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 lg:max-w-2xl"
          >
            {/* Keyword Input */}
            <div className="relative flex-1 flex items-center bg-white border border-gray-200 focus-within:border-[#2D8A68] rounded-lg h-10 px-3 transition-colors">
              <Search size={16} className="text-gray-400 shrink-0 mr-2" />
              <input
                type="text"
                value={keywordInput}
                onChange={(e) => setKeywordInput(e.target.value)}
                placeholder="Job title, skills, or keyword..."
                aria-label="Search job title or keywords"
                className="w-full text-xs sm:text-sm text-gray-900 placeholder:text-gray-400 outline-none bg-transparent"
              />
              {keywordInput && (
                <button
                  type="button"
                  onClick={() => {
                    setKeywordInput('');
                    setAppliedKeyword('');
                  }}
                  aria-label="Clear keyword"
                  className="text-gray-400 hover:text-gray-700 p-0.5 ml-1"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Location Input */}
            <div className="relative flex-1 flex items-center bg-white border border-gray-200 focus-within:border-[#2D8A68] rounded-lg h-10 px-3 transition-colors">
              <MapPin size={16} className="text-gray-400 shrink-0 mr-2" />
              <input
                type="text"
                value={locationInput}
                onChange={(e) => setLocationInput(e.target.value)}
                placeholder="City, country, or Remote..."
                aria-label="Search location"
                className="w-full text-xs sm:text-sm text-gray-900 placeholder:text-gray-400 outline-none bg-transparent"
              />
              {locationInput && (
                <button
                  type="button"
                  onClick={() => {
                    setLocationInput('');
                    setAppliedLocation('');
                  }}
                  aria-label="Clear location"
                  className="text-gray-400 hover:text-gray-700 p-0.5 ml-1"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Submit CTA */}
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="flex-1 sm:flex-none h-10 px-5 bg-[#2D8A68] hover:bg-[#237154] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors shrink-0"
              >
                Find Jobs
              </button>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(true)}
                className="lg:hidden h-10 px-3 bg-white border border-gray-200 hover:border-[#2D8A68] text-gray-700 rounded-lg inline-flex items-center gap-1.5 text-xs font-semibold shrink-0"
              >
                <Filter size={15} />
                Filters
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Main 3-Column Master-Detail Body */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
        <div className="flex items-start gap-5">
          {/* Column 1: Left Accordion Filters (Desktop) */}
          <aside className="hidden lg:block w-60 xl:w-64 shrink-0 sticky top-20">
            {renderSidebarContent()}
          </aside>

          {/* Column 2: Active Filter Chips + Job Cards Stack */}
          <section className="flex-1 min-w-0">
            {/* Active Filter Chips Bar + Sort Control */}
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex flex-wrap items-center gap-2">
                {activeChips.map((chip) => (
                  <span
                    key={chip.id}
                    className="inline-flex items-center gap-1.5 bg-white border border-gray-200 rounded-md px-2.5 py-1 text-xs font-medium text-gray-700"
                  >
                    <span>{chip.label}</span>
                    {chip.removable && (
                      <button
                        type="button"
                        onClick={chip.onRemove}
                        aria-label={`Remove ${chip.label} filter`}
                        className="text-gray-400 hover:text-gray-800"
                      >
                        <X size={12} />
                      </button>
                    )}
                  </span>
                ))}
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <select
                  aria-label="Sort jobs"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="h-8 px-2.5 bg-white border border-gray-200 rounded-md text-xs font-medium text-gray-700 focus:border-[#2D8A68] focus:outline-none"
                >
                  <option value="newest">Sort: Newest</option>
                  <option value="salary-desc">Sort: Highest Salary</option>
                  <option value="title-asc">Sort: Title (A-Z)</option>
                </select>
                {activeChips.some((c) => c.removable) && (
                  <button
                    type="button"
                    onClick={handleDeleteAllFilters}
                    className="text-xs font-semibold text-[#2D8A68] hover:text-[#237154] hover:underline shrink-0"
                  >
                    Delete All
                  </button>
                )}
              </div>
            </div>

            {/* Job Cards Feed */}
            {loadingJobs ? (
              <div className="bg-white rounded-xl border border-gray-200">
                <LoadingSpinner message="Loading active jobs..." />
              </div>
            ) : fetchError ? (
              <div className="bg-white rounded-xl border border-red-200 p-8 text-center">
                <AlertCircle size={34} className="text-red-500 mx-auto mb-3" />
                <h2 className="text-base font-bold text-gray-900 mb-1">Could not load jobs</h2>
                <p className="text-xs sm:text-sm text-gray-600 mb-5 max-w-md mx-auto">
                  {fetchError}
                </p>
                <button
                  type="button"
                  onClick={loadJobs}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2D8A68] text-white rounded-lg text-xs font-semibold hover:bg-[#237154] transition-colors"
                >
                  <RefreshCw size={14} />
                  Retry
                </button>
              </div>
            ) : filteredJobs.length === 0 ? (
              <div className="bg-white rounded-xl border border-gray-200 p-10 text-center">
                <Building2 size={36} className="text-gray-300 mx-auto mb-3" />
                <h2 className="text-base font-bold text-gray-900 mb-1">No matching jobs found</h2>
                <p className="text-xs sm:text-sm text-gray-500 mb-5 max-w-md mx-auto">
                  {jobs.length === 0
                    ? 'No active job postings are currently published. Check back soon or register as an employer to post a job.'
                    : 'Try adjusting your search keywords, location, or active sidebar filters.'}
                </p>
                {activeChips.some((c) => c.removable) && (
                  <button
                    type="button"
                    onClick={handleDeleteAllFilters}
                    className="px-4 py-2 bg-[#2D8A68] text-white rounded-lg text-xs font-semibold hover:bg-[#237154] transition-colors"
                  >
                    Reset All Filters
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-3.5">
                {paginatedJobs.map((job) => {
                  const isSelected = String(job.JobID) === String(selectedJobId);
                  const isSaved = savedJobIds.includes(String(job.JobID));
                  const aiScore = eligibilityResults[job.JobID]?.percentage;

                  return (
                    <article
                      key={job.JobID}
                      onClick={() => {
                        setSelectedJobId(job.JobID);
                        if (window.innerWidth < 1280) {
                          setMobileDetailOpen(true);
                        }
                      }}
                      className={`bg-white rounded-xl p-4 sm:p-5 transition-all cursor-pointer ${
                        isSelected
                          ? 'border-[1.5px] border-[#2D8A68] shadow-[0_6px_20px_rgba(45,138,104,0.10)]'
                          : 'border border-gray-200 hover:border-[#2D8A68]/50 hover:shadow-xs'
                      }`}
                    >
                      {/* Top Row: Logo + Title + Blue Company + Heart */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3.5 min-w-0">
                          <CompanyLogoBadge logo={job.Logo} name={job.CompanyName} />
                          <div className="min-w-0">
                            <h3 className="text-sm sm:text-base font-bold text-gray-900 leading-snug line-clamp-1">
                              {job.Title}
                            </h3>
                            <p className="text-xs sm:text-sm font-medium text-[#2B80E3] truncate mt-0.5">
                              {job.CompanyName}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => toggleSaveJob(job.JobID, e)}
                          aria-label={isSaved ? 'Remove from saved jobs' : 'Save job'}
                          className={`p-1.5 rounded-lg transition-colors shrink-0 ${
                            isSaved
                              ? 'text-[#E11D48] hover:bg-rose-50'
                              : 'text-gray-400 hover:text-[#E11D48] hover:bg-gray-50'
                          }`}
                        >
                          <Heart size={19} className={isSaved ? 'fill-current' : ''} />
                        </button>
                      </div>

                      {/* Hairline Divider */}
                      <div className="border-t border-gray-100 my-3.5" />

                      {/* Location & Salary */}
                      <div className="space-y-1.5 text-xs sm:text-sm">
                        <div className="flex items-center gap-2 text-gray-800 font-medium">
                          <MapPin size={15} className="text-gray-900 shrink-0" />
                          <span className="truncate">{job.Location}</span>
                        </div>
                        <div className="flex items-center gap-2 text-gray-900 font-semibold">
                          <CircleDollarSign size={15} className="text-gray-700 shrink-0" />
                          <span className="truncate">
                            {job.SalaryRange || 'Competitive Salary'}
                          </span>
                        </div>
                      </div>

                      {/* Bottom Row: Relative Posted Time + Details Button */}
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs text-gray-400">
                          <Clock size={13} className="shrink-0" />
                          <span>{formatRelativePostedTime(job.PostedAt)}</span>
                          {aiScore !== undefined && (
                            <span className="ml-2 px-2 py-0.5 rounded-full bg-[#E7F5EE] text-[#2D8A68] text-[11px] font-semibold">
                              {aiScore}% Match
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedJobId(job.JobID);
                            if (window.innerWidth < 1280) {
                              setMobileDetailOpen(true);
                            }
                          }}
                          className="px-4 py-1.5 rounded-lg border border-[#2D8A68]/60 text-[#2D8A68] text-xs font-semibold hover:bg-[#2D8A68] hover:text-white transition-colors"
                        >
                          Details
                        </button>
                      </div>
                    </article>
                  );
                })}

                {/* Pagination Bar */}
                {totalPages > 1 && (
                  <nav
                    aria-label="Job list pagination"
                    className="flex flex-wrap items-center justify-between gap-3 pt-2"
                  >
                    <span className="text-xs text-gray-500">
                      Showing {(currentPage - 1) * PAGE_SIZE + 1}&ndash;
                      {Math.min(currentPage * PAGE_SIZE, filteredJobs.length)} of {filteredJobs.length} jobs
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={currentPage <= 1}
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:border-[#2D8A68] disabled:opacity-40"
                      >
                        Prev
                      </button>
                      <span className="px-2.5 text-xs font-semibold text-gray-800">
                        {currentPage} / {totalPages}
                      </span>
                      <button
                        type="button"
                        disabled={currentPage >= totalPages}
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:border-[#2D8A68] disabled:opacity-40"
                      >
                        Next
                      </button>
                    </div>
                  </nav>
                )}
              </div>
            )}
          </section>

          {/* Column 3: Sticky Right-Hand Job Detail Preview Panel (xl+) */}
          <aside className="hidden xl:block w-[360px] 2xl:w-[400px] shrink-0">
            {renderDetailPanel(selectedJob, false)}
          </aside>
        </div>
      </div>

      {/* Mobile / Tablet Filter Slide-Over Drawer (< lg) */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-black/45"
            onClick={() => setMobileFiltersOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-full max-w-xs bg-[#F8F9FA] h-full overflow-y-auto p-4 z-10 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-gray-900">Filter Jobs</h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
                className="p-1.5 text-gray-500 hover:text-gray-900 bg-white rounded-lg border border-gray-200"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex-1">{renderSidebarContent()}</div>
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="w-full h-10 bg-[#2D8A68] text-white font-semibold text-sm rounded-lg"
            >
              Show {filteredJobs.length} Job{filteredJobs.length === 1 ? '' : 's'}
            </button>
          </div>
        </div>
      )}

      {/* Mobile / Tablet Job Detail Preview Sheet (< xl) */}
      {mobileDetailOpen && selectedJob && (
        <div
          className="fixed inset-0 z-50 xl:hidden flex items-end sm:items-center justify-center p-2 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileDetailOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-lg h-[88dvh] max-h-[760px]">
            {renderDetailPanel(selectedJob, true)}
          </div>
        </div>
      )}
    </div>
  );
}

export default JobExplorer;

