import React, { useEffect, useRef, useState } from "react";
import NavigationBar from "../components/NavigationBar";
import "../App.css";
import "../pages/spacing-utilities.css";
import { supabase } from "../supabaseClient";
import { Map, Wallet, Timer, CalendarClock, Building2 } from "lucide-react";
import { Link } from "react-router-dom";

function FindJobs() {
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

  // ✅ New: All job titles for search dropdown
  const [allJobTitles, setAllJobTitles] = useState([]);
  const [searchValue, setSearchValue] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef(null);

  // ✅ Fetch jobs with Employers join (include Logo)
  useEffect(() => {
    async function fetchJobs() {
      const { data, error } = await supabase
        .from("Jobs")
        .select(`
          JobID,
          Title,
          Location,
          SalaryRange,
          JobType,
          Requirements,
          ExperienceLevel,
          ApplicationDeadline,
          Employers!inner(CompanyName, Logo)
        `);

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
      const { data, error } = await supabase.from("Jobs").select("ExperienceLevel");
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
      const { data, error } = await supabase.from("Jobs").select("JobType");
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

  // ✅ Search button functionality
  const handleSearch = () => {
    setTitle(searchValue); // Sync search bar with filter
  };

  // Filtering logic
  const filteredJobs = jobs.filter((job) => {
    if (title && !job.Title?.toLowerCase().includes(title.toLowerCase())) return false;
    if (location && !job.Location?.toLowerCase().includes(location.toLowerCase())) return false;
    if (company && !job.CompanyName?.toLowerCase().includes(company.toLowerCase())) return false;
    if (selectedExp && job.ExperienceLevel !== selectedExp) return false;
    if (selectedJobType && job.JobType !== selectedJobType) return false;
    return true;
  });

  return (
    <div className="w-screen h-screen flex flex-col">
      <NavigationBar />

      {/* ✅ Search Bar with Dropdown */}
      <div className="pl-7 pr-7 w-full h-18 border-b border-b-2 border-gray-200 flex items-center justify-center img">
        <div className="h-full w-180 flex items-center justify-center">
          <div ref={searchRef} className="relative w-full h-13 rounded-md bg-white border-2 border-gray-200 flex items-center justify-between p-1">
            <input
              type="text"
              name="search-bar"
              placeholder="Search jobs..."
              value={searchValue}
              onChange={(e) => {
                setSearchValue(e.target.value);
                setSearchOpen(true);
              }}
              className="outline-0 w-full ml-2 text-md"
              autoComplete="off"
            />
            <button
              onClick={handleSearch}
              className="w-25 h-10 border-1 border-gray-400 bg-green-300 cursor-pointer transition duration-300 hover:bg-gray-950 hover:text-white rounded-sm"
            >
              Search
            </button>

            {/* Dropdown with all jobs */}
            {searchOpen && searchValue && (
              <ul className="absolute top-full left-0 right-0 bg-white border border-gray-300 rounded mt-2 max-h-60 overflow-auto shadow-md z-50">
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
                      className="px-4 py-2 cursor-pointer hover:bg-gray-100 border-b last:border-b-0"
                    >
                      {j}
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar filters */}
        <div className="w-[20vw] overflow-y-auto border-r border-gray-200 p-7 scrollbar-custom">
          <div className="text-4xl text-gray-900 mb-4">Filters</div>

          {/* Job Title */}
          <div ref={titleRef} className="relative mb-4">
            <div className="text-base text-gray-950">Job Title:</div>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full h-10 p-2 border-2 border-gray-200 rounded-md outline-0"
              placeholder="Enter Job Title"
              autoComplete="off"
            />
            {loadingTitle && <div className="absolute top-full left-0 z-50 mt-2 text-sm bg-white px-2 py-1 rounded border">Loading…</div>}
            {titleSuggestions.length > 0 && (
              <ul className="absolute top-full left-0 right-0 z-50 bg-white border border-gray-300 rounded mt-2 max-h-60 overflow-auto shadow-md px-2">
                {titleSuggestions.map((t, i) => (
                  <li key={i} onClick={() => { setTitle(t); setTitleSuggestions([]); }} className="px-4 py-2 cursor-pointer hover:bg-gray-100 border-b last:border-b-0">{t}</li>
                ))}
              </ul>
            )}
          </div>

          {/* Location */}
          <div ref={locationRef} className="relative mb-4">
            <div className="text-base text-gray-950">Location:</div>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full h-10 p-2 border-2 border-gray-200 rounded-md outline-0"
              placeholder="Enter Location"
              autoComplete="off"
            />
            {loadingLocation && <div className="absolute top-full left-0 z-50 mt-2 text-sm bg-white px-2 py-1 rounded border">Loading…</div>}
            {locationSuggestions.length > 0 && (
              <ul className="absolute top-full left-0 right-0 z-50 bg-white border border-gray-300 rounded mt-2 max-h-60 overflow-auto shadow-md px-2">
                {locationSuggestions.map((l, i) => (
                  <li key={i} onClick={() => { setLocation(l); setLocationSuggestions([]); }} className="px-4 py-2 cursor-pointer hover:bg-gray-100 border-b last:border-b-0">{l}</li>
                ))}
              </ul>
            )}
          </div>

          {/* Company */}
          <div ref={companyRef} className="relative mb-4">
            <div className="text-base text-gray-950">Company:</div>
            <input
              type="text"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              className="w-full h-10 p-2 border-2 border-gray-200 rounded-md outline-0"
              placeholder="Enter Company Name"
              autoComplete="off"
            />
            {loadingCompany && <div className="absolute top-full left-0 z-50 mt-2 text-sm bg-white px-2 py-1 rounded border">Loading…</div>}
            {companySuggestions.length > 0 && (
              <ul className="absolute top-full left-0 right-0 z-50 bg-white border border-gray-300 rounded mt-2 max-h-60 overflow-auto shadow-md px-2">
                {companySuggestions.map((c, i) => (
                  <li key={i} onClick={() => { setCompany(c); setCompanySuggestions([]); }} className="px-4 py-2 cursor-pointer hover:bg-gray-100 border-b last:border-b-0">{c}</li>
                ))}
              </ul>
            )}
          </div>

          {/* Experience Level */}
          <div ref={expRef} className="relative mb-4">
            <div className="text-base text-gray-950 mb-1">Experience Level:</div>
            <div
              className="w-full h-10 px-2 border-2 border-gray-200 rounded-md flex items-center justify-between cursor-pointer bg-white"
              onClick={() => setExpOpen(!expOpen)}
            >
              <span>{selectedExp || "Select Experience Level"}</span>
              <svg className={`w-4 h-4 transform transition-transform ${expOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </div>
            {expOpen && (
              <ul className="absolute top-full left-0 right-0 z-50 bg-white border border-gray-300 rounded mt-2 max-h-60 overflow-auto shadow-md">
                {experienceLevels.map((exp, i) => (
                  <li key={i} onClick={() => { setSelectedExp(exp); setExpOpen(false); }} className="px-4 py-2 cursor-pointer hover:bg-gray-100 border-b last:border-b-0">{exp}</li>
                ))}
              </ul>
            )}
          </div>

          {/* Job Type */}
          <div ref={jobTypeRef} className="relative mb-4">
            <div className="text-base text-gray-950 mb-1">Job Type:</div>
            <div
              className="w-full h-10 px-2 border-2 border-gray-200 rounded-md flex items-center justify-between cursor-pointer bg-white"
              onClick={() => setJobTypeOpen(!jobTypeOpen)}
            >
              <span>{selectedJobType || "Select Job Type"}</span>
              <svg className={`w-4 h-4 transform transition-transform ${jobTypeOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </div>
            {jobTypeOpen && (
              <ul className="absolute top-full left-0 right-0 z-50 bg-white border border-gray-300 rounded mt-2 max-h-60 overflow-auto shadow-md">
                {jobTypes.map((type, i) => (
                  <li key={i} onClick={() => { setSelectedJobType(type); setJobTypeOpen(false); }} className="px-4 py-2 cursor-pointer hover:bg-gray-100 border-b last:border-b-0">{type}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="mb-4 border-b-2 border-gray-200"></div>

          <div className="mb-4">
            <button
              onClick={clearFilters}
              className="w-full h-10 border-2 border-gray-950 rounded-md bg-gray-950 text-white hover:bg-white hover:text-gray-950 transition"
            >
              Clear Filters
            </button>
          </div>
        </div>

        {/* Job Cards */}
        <div className="w-full h-full bg-white flex flex-wrap p-4 overflow-y-scroll scrollbar-custom">
          {loadingJobs ? (
            <div className="text-gray-500 text-lg w-full h-full flex items-center justify-center">Loading jobs...</div>
          ) : filteredJobs.length === 0 ? (
            <div className="text-gray-500 text-lg w-full h-full flex items-center justify-center">No jobs found.</div>
          ) : (
            filteredJobs.map((job, i) => (
              <div
                key={i}
                className="w-90 h-[36rem] bg-white m-2 border-2 border-gray-200 rounded-xl p-4 flex flex-col justify-around items-center transition duration-300 hover:bg-gray-100"
              >
                {/* Employer Logo */}
                <div className="w-20 h-20 border-2 border-green-400 rounded-full flex items-center justify-center">
                  <div className="w-16 h-16 rounded-full flex items-center justify-center overflow-hidden">
                    {job.Logo ? (
                      <img src={job.Logo} alt="Logo" className="w-full h-full object-cover" />
                    ) : (
                      <div className="text-gray-400 text-sm">No Logo</div>
                    )}
                  </div>
                </div>

                <div className="w-full flex items-center flex-col">
                  <div className="text-2xl text-gray-700 font-bold mb-2">{job.Title}</div>
                  <div className="text-md text-gray-500 mb-4 flex items-center">
                    <Building2 size={16} className="mr-2" /> {job.CompanyName}
                  </div>
                  <div className="w-full border-b-2 border-b-gray-200 mb-4"></div>
                </div>

                <div className="w-full">
                  <div className="flex items-center mb-2">
                    <div className="w-6 h-6 flex items-center justify-center rounded-md bg-gray-200"><Map size={15} /></div>
                    <div className="ml-2 text-gray-700">{job.Location}</div>
                  </div>
                  <div className="flex items-center mb-2">
                    <div className="w-6 h-6 flex items-center justify-center rounded-md bg-gray-200"><Wallet size={15} /></div>
                    <div className="ml-2 text-gray-700 font-bold">{job.SalaryRange}</div>
                  </div>
                  <div className="flex items-center mb-2">
                    <div className="w-6 h-6 flex items-center justify-center rounded-md bg-gray-200"><Timer size={15} /></div>
                    <div className="ml-2 text-gray-700">{job.JobType}</div>
                  </div>
                  <div className="flex items-center mb-2">
                    <div className="w-6 h-6 flex items-center justify-center rounded-md bg-gray-200"><CalendarClock size={15} /></div>
                    <div className="ml-2 text-gray-700">{job.ApplicationDeadline}</div>
                  </div>
                </div>

                <div className="w-full">
                  <div className="text-lg font-bold text-gray-700 mb-1">Requirements</div>
                  <div className="w-full border-b-2 border-b-gray-200 mb-2"></div>
                  <div className="text-md text-gray-500">{job.Requirements}</div>
                </div>

                <Link
                  to={`/jobs/${job.JobID}`}
                  className="mt-4 w-full h-12 flex items-center justify-center bg-green-300 text-lg rounded-md border-2 border-gray-900 hover:bg-gray-950 hover:text-white transition"
                >
                  View Details
                </Link>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default FindJobs;
