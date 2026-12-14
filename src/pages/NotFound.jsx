import React from 'react';
import { Link } from 'react-router-dom';
import { Home, Briefcase, ArrowLeft } from 'lucide-react';

function NotFound() {
  return (
    <div className="min-h-[calc(100vh-4.5rem)] bg-[#F8F9FA] flex items-center justify-center px-4 py-16">
      <div className="max-w-md w-full bg-white rounded-xl border border-gray-200 shadow-xs p-8 text-center">
        <div className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-[#EDF7F2] text-[#2D8A68] text-xs font-semibold mb-4">
          404 — Page Not Found
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-3">
          We couldn&apos;t find that page
        </h1>
        <p className="text-sm sm:text-base text-gray-600 mb-8 leading-relaxed">
          The link you followed may be broken, or the page may have moved.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#2D8A68] text-white rounded-lg font-semibold text-sm hover:bg-[#237154] transition-colors"
          >
            <Home size={16} />
            Back to Home
          </Link>
          <Link
            to="/jobs"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-white text-[#2D8A68] border border-[#2D8A68]/60 rounded-lg font-semibold text-sm hover:bg-[#EDF7F2] transition-colors"
          >
            <Briefcase size={16} />
            Browse Jobs
          </Link>
        </div>
        <button
          type="button"
          onClick={() => window.history.back()}
          className="mt-5 inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 transition-colors"
        >
          <ArrowLeft size={14} />
          Go back to previous page
        </button>
      </div>
    </div>
  );
}

export default NotFound;

