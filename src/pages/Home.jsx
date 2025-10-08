import React from "react";
import { useState, useEffect } from "react";
import "./Home.css";
import Logo from "../assets/logo.svg";
import { Link } from "react-router"

const jobs = [
  {
    title: "Frontend Developer",
    company: "TechCorp",
    location: "Colombo",
    type: "Full-time",
  },
  {
    title: "UI/UX Designer",
    company: "DesignHub",
    location: "Kandy",
    type: "Part-time",
  },
  {
    title: "Backend Developer",
    company: "CodeBase",
    location: "Galle",
    type: "Full-time",
  },
  {
    title: "Project Manager",
    company: "BizWorld",
    location: "Jaffna",
    type: "Full-time",
  },
  {
    title: "QA Tester",
    company: "SoftTest",
    location: "Colombo",
    type: "Part-time",
  },
  {
    title: "Mobile Developer",
    company: "AppFlow",
    location: "Negombo",
    type: "Full-time",
  },
  {
    title: "Data Analyst",
    company: "DataX",
    location: "Matara",
    type: "Full-time",
  },
  {
    title: "HR Manager",
    company: "PeopleFirst",
    location: "Colombo",
    type: "Full-time",
  },
  {
    title: "Support Engineer",
    company: "HelpDesk",
    location: "Kandy",
    type: "Part-time",
  },
  {
    title: "DevOps Engineer",
    company: "CloudOps",
    location: "Colombo",
    type: "Full-time",
  },
  {
    title: "Content Writer",
    company: "WriteNow",
    location: "Galle",
    type: "Part-time",
  },
  {
    title: "Marketing Executive",
    company: "AdPro",
    location: "Jaffna",
    type: "Full-time",
  },
];

function Home() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const jobsPerSlide = 6;
  const totalSlides = Math.ceil(jobs.length / jobsPerSlide);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % totalSlides);
    }, 7000);
    return () => clearInterval(timer);
  }, [totalSlides]);

  const nextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % totalSlides);
  };

  const prevSlide = () => {
    setCurrentSlide((prev) => (prev - 1 + totalSlides) % totalSlides);
  };

  return (
    <>
      <div className="parent">
        <div className="child">
          <div className="nav_container">
            <nav className="nav">
              <div className="logo_container">
                <img src={Logo} alt="Hirehive" className="logo" />
              </div>

              <div className="link_container">
                <Link to="/" className="link">Home</Link>
                <Link to="jobs" className="link">Jobs</Link>
                <Link to="" className="link">For Employee</Link>
                <Link to="" className="link">For Admin</Link>
              </div>

              <div className="login_container">
                <button className="reg-btn">Login</button>
                <button className="reg-btn">Register</button>
              </div>
            </nav>
          </div>

          <div className="content_container">
            <div className="ai-tag">AI-Powered Career Growth</div>
            <div className="title">
              Your Next Opportunity
              <br />
              Starts with One Search.
            </div>

            <div className="search-container">
              <input
                type="text"
                name="career"
                className="search"
                placeholder="Find your Future..."
              />
              <button className="search-btn">Search</button>
            </div>

            <div className="sub-title">
              *Discover Your Future with a Single Search.*
            </div>
          </div>
        </div>
      </div>

      {/* Explore */}
      <div className="parent2">
        <div className="child2">
          <div className="sub">
            {/* Exclusive Listings */}
            <div className="head">Exclusive Listings</div>

            {/* Button Exchange */}
            <div className="exchange">
              <button className="ex-btn" onClick={prevSlide}>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke="currentColor"
                  className="size-6"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18"
                  />
                </svg>
              </button>

              <button className="ex-btn" onClick={nextSlide}>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke="currentColor"
                  className="size-6"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3"
                  />
                </svg>
              </button>
            </div>
          </div>

          {/* Listings */}
          <div className="slider-container">
            <div className="slider">
              {jobs
                .slice(
                  currentSlide * jobsPerSlide,
                  (currentSlide + 1) * jobsPerSlide
                )
                .map((job, index) => (
                  <div className="job-card" key={index}>
                    <div className="card-head">
                      <div className="card-img"></div>
                      <div className="card-title">{job.title}</div>
                    </div>
                    <p className="company">{job.company}</p>

                    <div className="card-time">
                      <div className="card-icon">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          fill="none"
                          viewBox="0 0 24 24"
                          strokeWidth={1.5}
                          stroke="currentColor"
                          className="size-6 location"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"
                          />
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z"
                          />
                        </svg>
                      </div>

                      <p>{job.location}</p>
                    </div>

                    <div className="card-time">
                      <div className="card-icon">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          fill="none"
                          viewBox="0 0 24 24"
                          strokeWidth={1.5}
                          stroke="currentColor"
                          className="size-6 location"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M20.25 14.15v4.25c0 1.094-.787 2.036-1.872 2.18-2.087.277-4.216.42-6.378.42s-4.291-.143-6.378-.42c-1.085-.144-1.872-1.086-1.872-2.18v-4.25m16.5 0a2.18 2.18 0 0 0 .75-1.661V8.706c0-1.081-.768-2.015-1.837-2.175a48.114 48.114 0 0 0-3.413-.387m4.5 8.006c-.194.165-.42.295-.673.38A23.978 23.978 0 0 1 12 15.75c-2.648 0-5.195-.429-7.577-1.22a2.016 2.016 0 0 1-.673-.38m0 0A2.18 2.18 0 0 1 3 12.489V8.706c0-1.081.768-2.015 1.837-2.175a48.111 48.111 0 0 1 3.413-.387m7.5 0V5.25A2.25 2.25 0 0 0 13.5 3h-3a2.25 2.25 0 0 0-2.25 2.25v.894m7.5 0a48.667 48.667 0 0 0-7.5 0M12 12.75h.008v.008H12v-.008Z"
                          />
                        </svg>
                      </div>

                      <p>{job.type}</p>
                    </div>

                    <div className="read-container">
                      <button>View Details</button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>
      {/* Discover */}
      <div className="parent3">
        <div className="child3">
          <div className="discover-tittle">Discover What’s Next for You.</div>
          <p className="description">Join HiveHive today to connect with leading<br />companies and fast-track your career.</p>
          <div className="btn-container">
            <button className="reg-btn">Login</button>
            <button className="reg-btn">Register</button>
          </div>
        </div>
      </div>
      {/* Final */}
      <div className="final">
        <button className="hy-link">Home</button>
        <button className="hy-link">Jobs</button>
        <button className="hy-link">For Employee</button>
        <button className="hy-link">For Admins</button>
      </div>
    </>
  );
}

export default Home;
