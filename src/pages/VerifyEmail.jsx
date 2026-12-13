import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';

function VerifyEmail() {
  return (
    <div className="min-h-[calc(100vh-4rem)] bg-gray-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl border border-gray-200 shadow-sm p-6 sm:p-8 text-center">
        <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <CheckCircle2 size={28} className="text-green-700" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900 mb-3">Email Verification</h1>
        <p className="text-sm sm:text-base text-gray-600 mb-6 leading-relaxed">
          Your HireHive account is automatically verified upon registration. You can sign in right
          away.
        </p>
        <Link
          to="/login"
          className="inline-flex items-center justify-center px-6 py-2.5 bg-[#87ED82] text-gray-900 border border-gray-900 rounded-lg font-semibold text-sm hover:bg-gray-900 hover:text-white transition-colors"
        >
          Go to Sign In
        </Link>
      </div>
    </div>
  );
}

export default VerifyEmail;
