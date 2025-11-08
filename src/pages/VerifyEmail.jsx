// VerifyEmail.jsx (placeholder)
import React from 'react'
import { Link } from 'react-router-dom'

function VerifyEmail() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl border-2 border-green-300 shadow-lg p-8 text-center">
        <h2 className="text-2xl font-bold text-gray-900 mb-4">Email Verification</h2>
        <p className="text-gray-600 mb-6">
          Email verification is not required for this application. 
          Your account is automatically verified upon registration.
        </p>
        <Link 
          to="/login"
          className="inline-block bg-green-300 text-white py-2 px-6 rounded-lg hover:bg-green-400 transition-colors duration-300"
        >
          Go to Login
        </Link>
      </div>
    </div>
  )
}

export default VerifyEmail