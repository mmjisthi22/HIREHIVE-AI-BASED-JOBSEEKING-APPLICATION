import React from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Briefcase, Building2, CheckCircle2, ArrowRight } from 'lucide-react';
import JobExplorer from '../components/JobExplorer';
import { useAuth } from '../contexts/useAuth';
import Logo from '../assets/logo.svg';

function Home() {
  const { user } = useAuth();

  return (
    <div className="w-full min-h-[calc(100vh-4rem)] bg-[#F8F9FA] flex flex-col">
      {/* Primary Interactive 3-Column Job Discovery Board (Exact Reference UI) */}
      <div className="flex-1">
        <JobExplorer syncUrl={false} />
      </div>

      {/* Minimalist HireHive AI & Platform Strip */}
      <section className="w-full bg-white border-t border-gray-200 py-10 mt-6">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="p-5 rounded-xl border border-gray-200 bg-[#F8F9FA] flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-lg bg-[#EDF7F2] text-[#2D8A68] flex items-center justify-center shrink-0">
                <Sparkles size={19} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-gray-900">AI Skill Gap Analyzer</h2>
                <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                  Compare your skills against real openings and uncover actionable gaps before you apply.
                </p>
                <Link
                  to={user?.role === 'jobseeker' ? '/ai-tools' : '/register'}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#2D8A68] hover:underline mt-2.5"
                >
                  {user?.role === 'jobseeker' ? 'Open AI Tools' : 'Get Started Free'}
                  <ArrowRight size={13} />
                </Link>
              </div>
            </div>

            <div className="p-5 rounded-xl border border-gray-200 bg-[#F8F9FA] flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-lg bg-[#EDF7F2] text-[#2D8A68] flex items-center justify-center shrink-0">
                <CheckCircle2 size={19} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-gray-900">One-Click Applications</h2>
                <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                  Apply directly from the job preview panel and track shortlist &amp; interview updates in real time.
                </p>
                <Link
                  to={user?.role === 'jobseeker' ? '/my-applications' : '/jobs'}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#2D8A68] hover:underline mt-2.5"
                >
                  {user?.role === 'jobseeker' ? 'Track Applications' : 'Explore All Roles'}
                  <ArrowRight size={13} />
                </Link>
              </div>
            </div>

            <div className="p-5 rounded-xl border border-gray-200 bg-[#F8F9FA] flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-lg bg-[#EDF7F2] text-[#2D8A68] flex items-center justify-center shrink-0">
                <Building2 size={19} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-gray-900">Hire Faster with AI Fit</h2>
                <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                  Post active roles, score candidate fit instantly, and track hiring conversion analytics.
                </p>
                <Link
                  to={user?.role === 'employer' ? '/job-management' : '/register?role=employer'}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#2D8A68] hover:underline mt-2.5"
                >
                  {user?.role === 'employer' ? 'Manage Job Posts' : 'For Employers'}
                  <ArrowRight size={13} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Clean Minimal Footer */}
      <footer className="w-full bg-white border-t border-gray-200 py-6">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link to="/" className="shrink-0">
              <img src={Logo} alt="HireHive" className="h-6 w-auto" />
            </Link>
            <span className="text-xs text-gray-400">
              &bull; &copy; {new Date().getFullYear()} All rights reserved.
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5 text-xs font-medium text-gray-500">
            <Link to="/" className="hover:text-[#2D8A68] transition-colors">
              Home
            </Link>
            <Link to="/jobs" className="hover:text-[#2D8A68] transition-colors">
              Find Jobs
            </Link>
            <Link
              to={user?.role === 'employer' ? '/job-management' : '/register?role=employer'}
              className="hover:text-[#2D8A68] transition-colors inline-flex items-center gap-1"
            >
              <Briefcase size={13} />
              For Employers
            </Link>
            {!user && (
              <Link to="/login" className="hover:text-[#2D8A68] transition-colors">
                Sign In
              </Link>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}

export default Home;
