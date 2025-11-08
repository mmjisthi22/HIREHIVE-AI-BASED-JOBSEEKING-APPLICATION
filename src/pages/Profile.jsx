import React from 'react'
import NavigationBar from '../components/NavigationBar'
import { useAuth } from '../contexts/AuthContext'

function Profile() {
  const { user } = useAuth()

  return (
    <div className="min-h-screen bg-gray-50">
      
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-2xl mx-auto bg-white rounded-lg shadow-md p-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-6">User Profile</h1>
          
          {user ? (
            <div className="space-y-4">
              {/* Auth User Info */}
              <div className="border-b pb-4">
                <h2 className="text-lg font-semibold text-gray-700 mb-3">Account Information</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-600">Email</label>
                    <p className="mt-1 text-sm text-gray-900">{user.email}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-600">User ID</label>
                    <p className="mt-1 text-sm text-gray-900 font-mono">{user.id}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-600">Email Verified</label>
                    <p className="mt-1 text-sm text-gray-900">
                      {user.email_verified ? 'Yes' : 'No'}
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-600">Login Status</label>
                    <p className="mt-1 text-sm text-gray-900">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        user.is_logged_in 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-gray-100 text-gray-800'
                      }`}>
                        {user.is_logged_in ? 'Currently Logged In' : 'Logged Out'}
                      </span>
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-600">Last Login</label>
                    <p className="mt-1 text-sm text-gray-900">
                      {user.last_login ? new Date(user.last_login).toLocaleString() : 'N/A'}
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-600">Account Created</label>
                    <p className="mt-1 text-sm text-gray-900">
                      {user.created_at ? new Date(user.created_at).toLocaleString() : 'N/A'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Profile Data */}
              <div>
                <h2 className="text-lg font-semibold text-gray-700 mb-3">Profile Information</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-600">Full Name</label>
                    <p className="mt-1 text-sm text-gray-900">{user.full_name || 'Not set'}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-600">User Type</label>
                    <p className="mt-1 text-sm text-gray-900 capitalize">{user.role || 'Not set'}</p>
                  </div>
                </div>
              </div>

              {/* Security Info */}
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <h3 className="text-sm font-medium text-yellow-800 mb-2">Security Notice</h3>
                <p className="text-sm text-yellow-700">
                  You can only be logged in on one device at a time. 
                  If you login from another device, you will be automatically logged out from this device.
                </p>
              </div>
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-gray-600">No user data available. Please log in.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default Profile