import React, { useEffect, useRef, useState } from "react";
import NavigationBar from "../components/NavigationBar";
import "../App.css";
import "../pages/spacing-utilities.css";
import { supabase } from "../supabaseClient";
import { Map, Wallet, Timer, CalendarClock, Building2, Search, Filter, X, UserCheck, Loader } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from '../contexts/AuthContext';
import { useEligibilityCheck } from "../hooks/useEligibilityCheck";

// Custom hook for scroll animations
const useScrollAnimation = (threshold = 0.1) => {
  const [isVisible, setIsVisible] = useState(false);
  const elementRef = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
        }
      },
      { threshold }
    );

    if (elementRef.current) {
      observer.observe(elementRef.current);
    }

    return () => {
      if (elementRef.current) {
        observer.unobserve(elementRef.current);
      }
    };
  }, [threshold]);

  return [elementRef, isVisible];
};

// Progress Bar Component
const ProgressBar = ({ percentage, description }) => {
  const getProgressColor = (percent) => {
    if (percent >= 80) return 'bg-green-500';
    if (percent >= 60) return 'bg-green-400';
    if (percent >= 40) return 'bg-yellow-500';
    if (percent >= 20) return 'bg-orange-500';
    return 'bg-red-500';
  };

  const getTextColor = (percent) => {
    if (percent >= 80) return 'text-green-600';
    if (percent >= 60) return 'text-green-600';
    if (percent >= 40) return 'text-yellow-600';
    if (percent >= 20) return 'text-orange-600';
    return 'text-red-600';
  };

  return (
    <div className="mt-3 p-4 bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg border border-green-200 shadow-sm">
      <div className="flex justify-between items-center mb-2">
        <span className="text-sm font-semibold text-gray-700 flex items-center gap-2">
          <UserCheck size={16} className="text-green-500" />
          AI Match Score
        </span>
        <span className={`text-lg font-bold ${getTextColor(percentage)}`}>
          {percentage}%
        </span>
      </div>
      <div className="w-full bg-gray-200 rounded-full h-3 mb-2">
        <div 
          className={`h-3 rounded-full transition-all duration-1000 ease-out ${getProgressColor(percentage)}`}
          style={{ width: `${percentage}%` }}
        ></div>
      </div>
      <p className="text-sm text-gray-700 font-medium mt-2 line-clamp-2">
        {description}
      </p>
    </div>
  );
};

function FindJobs() {
  const { user } = useAuth();
  const {
    eligibilityLoading,
    eligibilityResults,
    checkEligibility,
    clearEligibilityResult
  } = useEligibilityCheck();

  const [title, setTitle] = useState("");
  const [titleSuggestions, setTitleSuggestions] = useState([]);
  const [loadingTitle, setLoadingTitle] = useState(false);

  const [location, setLocation] = useState("");
  const [locationSuggestions, setLocationSuggestions] = useState([]);
  const [loadingLocation, setLoadingLocation] = useState(false);

  const [company, setCompany] = useState("");
  const [companySuggestions, setCompanySuggestions] = useState([]);
  const [loadingCompany, setLoadingCompany] = useState(false);

  const [experienceLevels, setExperienceLevels] = useState([]);
  const [selectedExp, setSelectedExp] = useState("");
  const [expOpen, setExpOpen] = useState(false);
  const expRef = useRef(null);

  const [jobTypes, setJobTypes] = useState([]);
  const [selectedJobType, setSelectedJobType] = useState("");
  const [jobTypeOpen, setJobTypeOpen] = useState(false);
  const jobTypeRef = useRef(null);

  const titleRef = useRef(null);
  const locationRef = useRef(null);
  const companyRef = useRef(null);

  const [jobs, setJobs] = useState([]);
  const [loadingJobs, setLoadingJobs] = useState(true);

  // All job titles for search dropdown
  const [allJobTitles, setAllJobTitles] = useState([]);
  const [searchValue, setSearchValue] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef(null);

  // Filter toggle state
  const [showFilters, setShowFilters] = useState(true);
  const [isFilterAnimating, setIsFilterAnimating] = useState(false);

  // Scroll animation refs
  const [searchRefAnim, searchVisible] = useScrollAnimation(0.3);
  const [filtersRef, filtersVisible] = useScrollAnimation(0.2);
  const [jobsRef, jobsVisible] = useScrollAnimation(0.1);

  // Handle filter toggle with animation
  const handleFilterToggle = () => {
    setIsFilterAnimating(true);
    setShowFilters(!showFilters);
    setTimeout(() => setIsFilterAnimating(false), 300);
  };

  // Fetch jobs with Employers join (include Logo) - Only active jobs
  useEffect(() => {
    async function fetchJobs() {
      const { data, error } = await supabase
        .from("Jobs")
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
          Employers!inner(CompanyName, Logo)
        `)
        .eq('Status', 'Active');

      if (error) {
        console.error("Error fetching jobs:", error.message);
      } else {
        const formatted = data.map((job) => ({
          ...job,
          CompanyName: job.Employers?.CompanyName || "",
          Logo: job.Employers?.Logo || "",
        }));
        setJobs(formatted || []);
        setAllJobTitles([...new Set(formatted.map((j) => j.Title).filter(Boolean))]);
      }
      setLoadingJobs(false);
    }
    fetchJobs();
  }, []);

  // Fetch unique experience levels
  useEffect(() => {
    async function fetchExperienceLevels() {
      const { data, error } = await supabase
        .from("Jobs")
        .select("ExperienceLevel")
        .eq('Status', 'Active');
      if (!error && data) {
        const unique = [...new Set(data.map((d) => d.ExperienceLevel).filter(Boolean))];
        setExperienceLevels(unique);
      }
    }
    fetchExperienceLevels();
  }, []);

  // Fetch unique job types
  useEffect(() => {
    async function fetchJobTypes() {
      const { data, error } = await supabase
        .from("Jobs")
        .select("JobType")
        .eq('Status', 'Active');
      if (!error && data) {
        const unique = [...new Set(data.map((d) => d.JobType).filter(Boolean))];
        setJobTypes(unique);
      }
    }
    fetchJobTypes();
  }, []);

  // Close dropdowns when clicking outside
  useEffect(() => {
    function handleClickOutside(e) {
      if (titleRef.current && !titleRef.current.contains(e.target)) setTitleSuggestions([]);
      if (locationRef.current && !locationRef.current.contains(e.target)) setLocationSuggestions([]);
      if (companyRef.current && !companyRef.current.contains(e.target)) setCompanySuggestions([]);
      if (expRef.current && !expRef.current.contains(e.target)) setExpOpen(false);
      if (jobTypeRef.current && !jobTypeRef.current.contains(e.target)) setJobTypeOpen(false);
      if (searchRef.current && !searchRef.current.contains(e.target)) setSearchOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Debounce helper
  const debounce = (fn, delay = 300) => {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  };

  // Generic fetch suggestions
  const fetchSuggestions = async (table, column, value, setFn, setLoading) => {
    if (!value) return setFn([]);
    setLoading(true);
    const { data, error } = await supabase
      .from(table)
      .select(column)
      .ilike(column, `%${value}%`);
    if (!error && data) {
      setFn([...new Set(data.map((d) => d[column]).filter(Boolean))]);
    }
    setLoading(false);
  };

  // Title suggestions
  useEffect(() => {
    const handler = debounce(() =>
      fetchSuggestions("Jobs", "Title", title, setTitleSuggestions, setLoadingTitle)
    );
    if (title) handler();
    else setTitleSuggestions([]);
  }, [title]);

  // Location suggestions
  useEffect(() => {
    const handler = debounce(() =>
      fetchSuggestions("Jobs", "Location", location, setLocationSuggestions, setLoadingLocation)
    );
    if (location) handler();
    else setLocationSuggestions([]);
  }, [location]);

  // Company suggestions
  useEffect(() => {
    const handler = debounce(() =>
      fetchSuggestions("Employers", "CompanyName", company, setCompanySuggestions, setLoadingCompany)
    );
    if (company) handler();
    else setCompanySuggestions([]);
  }, [company]);

  // Clear all filters
  const clearFilters = () => {
    setTitle("");
    setLocation("");
    setCompany("");
    setSelectedExp("");
    setSelectedJobType("");
    setSearchValue("");
  };

  // Search button functionality
  const handleSearch = () => {
    setTitle(searchValue);
  };

  // Filtering logic - Only active jobs
  const filteredJobs = jobs.filter((job) => {
    if (title && !job.Title?.toLowerCase().includes(title.toLowerCase())) return false;
    if (location && !job.CompanyName?.toLowerCase().includes(location.toLowerCase())) return false;
    if (company && !job.CompanyName?.toLowerCase().includes(company.toLowerCase())) return false;
    if (selectedExp && job.ExperienceLevel !== selectedExp) return false;
    if (selectedJobType && job.JobType !== selectedJobType) return false;
    return job.Status === 'Active';
  });

  // Format date for display
  const formatDate = (dateString) => {
    if (!dateString) return 'No deadline';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  // Handle eligibility check
  const handleCheckEligibility = async (jobId) => {
    if (!user || user.role !== 'jobseeker') {
      alert('This feature is only available for job seekers. Please log in as a job seeker to use AI eligibility check.');
      return;
    }

    try {
      await checkEligibility(jobId, user.id);
    } catch (error) {
      console.error('Eligibility check failed:', error);
    }
  };

  return (
    <div className="w-full min-h-screen flex flex-col bg-gray-50">
      {/* Search Bar with Dropdown */}
      <div ref={searchRefAnim} className="px-6 w-full h-16 border-b border-gray-300 flex items-center justify-center relative z-50">
        <div className="h-full w-full max-w-4xl flex items-center justify-between gap-4">
          {/* Filter Toggle Button with Animation */}
          <button
            onClick={handleFilterToggle}
            className={`flex items-center gap-2 h-10 px-4 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-all duration-300 ${
              isFilterAnimating ? 'scale-95' : 'scale-100'
            }`}
          >
            {showFilters ? <X size={18} /> : <Filter size={18} />}
            <span className="text-sm font-medium">Filters</span>
          </button>

          <div ref={searchRef} className={`relative w-full max-w-2xl h-12 rounded-lg bg-white border border-gray-300 flex items-center justify-between p-1 transition-all duration-500 ${
            searchVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
          }`}>
            <Search size={18} className="text-gray-400 ml-3 mr-2" />
            <input
              type="text"
              name="search-bar"
              placeholder="Search jobs..."
              value={searchValue}
              onChange={(e) => {
                setSearchValue(e.target.value);
                setSearchOpen(true);
              }}
              className="outline-0 w-full ml-1 text-sm text-gray-700"
              autoComplete="off"
            />
            <button
              onClick={handleSearch}
              className="w-20 h-9 bg-green-500 text-white text-sm font-medium rounded-md hover:bg-green-600 transition-all duration-200"
            >
              Search
            </button>

            {/* Dropdown with all jobs - Fixed z-index */}
            {searchOpen && searchValue && (
              <ul className="absolute top-full left-0 right-0 bg-white border border-gray-300 rounded-md mt-1 max-h-48 overflow-auto shadow-lg z-60">
                {allJobTitles
                  .filter((j) => j.toLowerCase().includes(searchValue.toLowerCase()))
                  .map((j, i) => (
                    <li
                      key={i}
                      onClick={() => {
                        setSearchValue(j);
                        setTitle(j);
                        setSearchOpen(false);
                      }}
                      className="px-3 py-2 text-sm cursor-pointer hover:bg-green-50 border-b border-gray-200 last:border-b-0 transition-colors duration-150"
                    >
                      {j}
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-1">
        {/* Sidebar filters with slide animation */}
        <div 
          ref={filtersRef} 
          className={`h-full overflow-y-auto border-r border-gray-300 p-4 scrollbar-custom bg-white transition-all duration-300 ${
            showFilters 
              ? 'w-64 opacity-100 translate-x-0' 
              : 'w-0 opacity-0 -translate-x-full'
          }`}
          style={{ 
            flexShrink: 0,
            minWidth: showFilters ? '16rem' : '0',
            maxWidth: showFilters ? '16rem' : '0'
          }}
        >
          <div className="text-2xl font-bold text-gray-900 mb-4">Filters</div>

          {/* Job Title */}
          <div ref={titleRef} className="relative mb-3">
            <div className="text-sm font-medium text-gray-900 mb-1">Job Title</div>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full h-9 px-3 border border-gray-300 rounded-md outline-none focus:border-green-500 transition-colors duration-200 text-sm text-gray-700"
              placeholder="Job title"
              autoComplete="off"
            />
            {loadingTitle && <div className="absolute top-full left-0 z-50 mt-1 text-xs bg-white px-2 py-1 rounded border border-gray-300">Loading…</div>}
            {titleSuggestions.length > 0 && (
              <ul className="absolute top-full left-0 right-0 z-50 bg-white border border-gray-300 rounded-md mt-1 max-h-48 overflow-auto shadow-lg">
                {titleSuggestions.map((t, i) => (
                  <li 
                    key={i} 
                    onClick={() => { setTitle(t); setTitleSuggestions([]); }} 
                    className="px-3 py-2 text-sm cursor-pointer hover:bg-green-50 border-b border-gray-200 last:border-b-0 transition-colors duration-150"
                  >
                    {t}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Location */}
          <div ref={locationRef} className="relative mb-3">
            <div className="text-sm font-medium text-gray-900 mb-1">Location</div>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full h-9 px-3 border border-gray-300 rounded-md outline-none focus:border-green-500 transition-colors duration-200 text-sm text-gray-700"
              placeholder="Location"
              autoComplete="off"
            />
            {loadingLocation && <div className="absolute top-full left-0 z-50 mt-1 text-xs bg-white px-2 py-1 rounded border border-gray-300">Loading…</div>}
            {locationSuggestions.length > 0 && (
              <ul className="absolute top-full left-0 right-0 z-50 bg-white border border-gray-300 rounded-md mt-1 max-h-48 overflow-auto shadow-lg">
                {locationSuggestions.map((l, i) => (
                  <li 
                    key={i} 
                    onClick={() => { setLocation(l); setLocationSuggestions([]); }} 
                    className="px-3 py-2 text-sm cursor-pointer hover:bg-green-50 border-b border-gray-200 last:border-b-0 transition-colors duration-150"
                  >
                    {l}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Company */}
          <div ref={companyRef} className="relative mb-3">
            <div className="text-sm font-medium text-gray-900 mb-1">Company</div>
            <input
              type="text"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              className="w-full h-9 px-3 border border-gray-300 rounded-md outline-none focus:border-green-500 transition-colors duration-200 text-sm text-gray-700"
              placeholder="Company"
              autoComplete="off"
            />
            {loadingCompany && <div className="absolute top-full left-0 z-50 mt-1 text-xs bg-white px-2 py-1 rounded border border-gray-300">Loading…</div>}
            {companySuggestions.length > 0 && (
              <ul className="absolute top-full left-0 right-0 z-50 bg-white border border-gray-300 rounded-md mt-1 max-h-48 overflow-auto shadow-lg">
                {companySuggestions.map((c, i) => (
                  <li 
                    key={i} 
                    onClick={() => { setCompany(c); setCompanySuggestions([]); }} 
                    className="px-3 py-2 text-sm cursor-pointer hover:bg-green-50 border-b border-gray-200 last:border-b-0 transition-colors duration-150"
                  >
                    {c}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Experience Level */}
          <div ref={expRef} className="relative mb-3">
            <div className="text-sm font-medium text-gray-900 mb-1">Experience</div>
            <div
              className="w-full h-9 px-3 border border-gray-300 rounded-md flex items-center justify-between cursor-pointer bg-white hover:border-green-500 transition-colors duration-200"
              onClick={() => setExpOpen(!expOpen)}
            >
              <span className="text-sm text-gray-700">{selectedExp || "Select level"}</span>
              <svg className={`w-3 h-3 transform transition-transform duration-200 ${expOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </div>
            {expOpen && (
              <ul className="absolute top-full left-0 right-0 z-50 bg-white border border-gray-300 rounded-md mt-1 max-h-48 overflow-auto shadow-lg">
                {experienceLevels.map((exp, i) => (
                  <li 
                    key={i} 
                    onClick={() => { setSelectedExp(exp); setExpOpen(false); }} 
                    className="px-3 py-2 text-sm cursor-pointer hover:bg-green-50 border-b border-gray-200 last:border-b-0 transition-colors duration-150"
                  >
                    {exp}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Job Type */}
          <div ref={jobTypeRef} className="relative mb-4">
            <div className="text-sm font-medium text-gray-900 mb-1">Job Type</div>
            <div
              className="w-full h-9 px-3 border border-gray-300 rounded-md flex items-center justify-between cursor-pointer bg-white hover:border-green-500 transition-colors duration-200"
              onClick={() => setJobTypeOpen(!jobTypeOpen)}
            >
              <span className="text-sm text-gray-700">{selectedJobType || "Select type"}</span>
              <svg className={`w-3 h-3 transform transition-transform duration-200 ${jobTypeOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </div>
            {jobTypeOpen && (
              <ul className="absolute top-full left-0 right-0 z-50 bg-white border border-gray-300 rounded-md mt-1 max-h-48 overflow-auto shadow-lg">
                {jobTypes.map((type, i) => (
                  <li 
                    key={i} 
                    onClick={() => { setSelectedJobType(type); setJobTypeOpen(false); }} 
                    className="px-3 py-2 text-sm cursor-pointer hover:bg-green-50 border-b border-gray-200 last:border-b-0 transition-colors duration-150"
                  >
                    {type}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mb-3 border-b border-gray-300"></div>

          <div className="mb-2">
            <button
              onClick={clearFilters}
              className="w-full h-9 border border-gray-900 rounded-md bg-gray-900 text-white text-sm font-medium hover:bg-white hover:text-gray-900 transition-all duration-200"
            >
              Clear Filters
            </button>
          </div>
        </div>

        {/* Job List - List View */}
        <div ref={jobsRef} className={`flex-1 bg-gray-50 overflow-y-auto transition-all duration-300 ${
          showFilters ? '' : 'pl-6'
        }`}>
          {loadingJobs ? (
            <div className={`text-gray-500 text-base w-full h-full flex items-center justify-center transition-all duration-500 ${
              jobsVisible ? 'opacity-100' : 'opacity-0'
            }`}>
              Loading jobs...
            </div>
          ) : filteredJobs.length === 0 ? (
            <div className={`text-gray-500 text-base w-full h-full flex items-center justify-center transition-all duration-500 ${
              jobsVisible ? 'opacity-100' : 'opacity-0'
            }`}>
              No jobs found
            </div>
          ) : (
            <div className="p-6 space-y-4">
              {filteredJobs.map((job, i) => (
                <div
                  key={job.JobID}
                  className={`bg-white rounded-xl border-2 border-gray-200 p-6 hover:border-green-300 hover:shadow-lg transition-all duration-300 ${
                    jobsVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
                  }`}
                  style={{ transitionDelay: `${i * 50}ms` }}
                >
                  <div className="flex items-start gap-6">
                    {/* Company Logo - Square Box */}
                    <div className="flex-shrink-0">
                      <div className="w-20 h-20 border-2 border-green-300 rounded-lg flex items-center justify-center bg-white overflow-hidden">
                        {job.Logo ? (
                          <img 
                            src={job.Logo} 
                            alt={`${job.CompanyName} logo`} 
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Building2 size={32} className="text-gray-400" />
                        )}
                      </div>
                    </div>

                    {/* Job Details */}
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 mb-4">
                        <div className="flex-1">
                          <h3 className="text-xl font-bold text-gray-900 mb-2 line-clamp-1">
                            {job.Title}
                          </h3>
                          <p className="text-gray-600 text-base mb-3 line-clamp-2">
                            {job.Description || "No description available"}
                          </p>
                          <div className="text-sm text-gray-500 flex items-center gap-2">
                            <Building2 size={16} />
                            <span>{job.CompanyName}</span>
                          </div>
                        </div>
                      </div>

                      {/* Job Metadata */}
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-gray-200">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                            <Wallet size={16} className="text-green-600" />
                          </div>
                          <div>
                            <div className="text-xs text-gray-500">Salary</div>
                            <div className="text-sm font-semibold text-gray-900">{job.SalaryRange || "Not specified"}</div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                            <Timer size={16} className="text-green-600" />
                          </div>
                          <div>
                            <div className="text-xs text-gray-500">Job Type</div>
                            <div className="text-sm font-semibold text-gray-900">{job.JobType}</div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                            <Building2 size={16} className="text-green-600" />
                          </div>
                          <div>
                            <div className="text-xs text-gray-500">Experience</div>
                            <div className="text-sm font-semibold text-gray-900">{job.ExperienceLevel}</div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                            <CalendarClock size={16} className="text-green-600" />
                          </div>
                          <div>
                            <div className="text-xs text-gray-500">Deadline</div>
                            <div className="text-sm font-semibold text-gray-900">{formatDate(job.ApplicationDeadline)}</div>
                          </div>
                        </div>
                      </div>

                      {/* Action Buttons - Moved to bottom */}
                      <div className="mt-6 pt-4 border-t border-gray-200 flex flex-col sm:flex-row gap-3">
                        <Link
                          to={`/jobs/${job.JobID}`}
                          className="flex-1 bg-green-300 text-gray-900 px-6 py-3 rounded-lg border-2 border-gray-900 hover:bg-gray-900 hover:text-white transition-all duration-200 font-medium text-sm text-center"
                        >
                          View Details
                        </Link>
                        
                        {user && user.role === 'jobseeker' && (
                          <button
                            onClick={() => handleCheckEligibility(job.JobID)}
                            disabled={eligibilityLoading[job.JobID]}
                            className="flex-1 flex items-center justify-center gap-2 bg-gradient-to-r from-green-500 to-green-600 text-white px-6 py-3 rounded-lg border-2 border-green-600 hover:from-green-600 hover:to-green-700 transition-all duration-200 font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed shadow-md"
                          >
                            {eligibilityLoading[job.JobID] ? (
                              <>
                                <Loader size={16} className="animate-spin" />
                                AI Analyzing...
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

                      {/* Eligibility Results */}
                      {eligibilityResults[job.JobID] && (
                        <ProgressBar 
                          percentage={eligibilityResults[job.JobID].percentage}
                          description={eligibilityResults[job.JobID].description}
                        />
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default FindJobs;