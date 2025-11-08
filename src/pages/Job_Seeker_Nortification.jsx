import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../supabaseClient';
import { Bell, Calendar, Eye } from 'lucide-react';
import NavigationBar from '../components/NavigationBar';

function Job_Seeker_Notification() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [selectedNotification, setSelectedNotification] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      fetchNotifications();
    }
  }, [user]);

  const fetchNotifications = async () => {
    try {
      setLoading(true);

      // Get job seeker ID
      const { data: jobSeekerData, error: jobSeekerError } = await supabase
        .from('Job_Seekers')
        .select('id')
        .eq('user_id', user.id)
        .single();

      if (jobSeekerError) {
        console.error('Error fetching job seeker:', jobSeekerError);
        throw jobSeekerError;
      }

      // Fetch notifications
      const { data, error } = await supabase
        .from('Notifications')
        .select('*')
        .eq('Job_Seeker_id', jobSeekerData.id)
        .order('Date', { ascending: false });

      if (error) {
        console.error('Error fetching notifications:', error);
        throw error;
      }

      setNotifications(data || []);
      
      // Set first notification as selected if available
      if (data && data.length > 0) {
        setSelectedNotification(data[0]);
      }
    } catch (error) {
      console.error('Error fetching notifications:', error);
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  };

  const handleNotificationClick = async (notification) => {
    setSelectedNotification(notification);
  };

  const handleMarkAsRead = async (notification) => {
    if (!notification.Viewed) {
      try {
        const { error } = await supabase
          .from('Notifications')
          .update({ Viewed: true })
          .eq('NotificationID', notification.NotificationID);

        if (error) throw error;

        // Update local state
        setNotifications(prev =>
          prev.map(n =>
            n.NotificationID === notification.NotificationID
              ? { ...n, Viewed: true }
              : n
          )
        );

        // Update selected notification if it's the current one
        if (selectedNotification && selectedNotification.NotificationID === notification.NotificationID) {
          setSelectedNotification({ ...notification, Viewed: true });
        }

      } catch (error) {
        console.error('Error updating notification:', error);
        alert('Failed to mark notification as read. Please try again.');
      }
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Function to delete old notifications (older than 3 days)
  const cleanupOldNotifications = async () => {
    try {
      const threeDaysAgo = new Date();
      threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
      
      const { data: jobSeekerData } = await supabase
        .from('Job_Seekers')
        .select('id')
        .eq('user_id', user.id)
        .single();

      if (jobSeekerData) {
        const { error } = await supabase
          .from('Notifications')
          .delete()
          .eq('Job_Seeker_id', jobSeekerData.id)
          .lt('Date', threeDaysAgo.toISOString());

        if (error) {
          console.error('Error cleaning up old notifications:', error);
        } else {
          fetchNotifications();
        }
      }
    } catch (error) {
      console.error('Error in cleanup:', error);
    }
  };

  // Clean up old notifications on component mount
  useEffect(() => {
    if (user) {
      cleanupOldNotifications();
    }
  }, [user]);

  if (loading) {
    return (
      <>

        <div className="min-h-screen bg-gray-50 p-6">
          <div className="max-w-7xl mx-auto">
            <h1 className="text-3xl font-bold text-gray-900 mb-8">Notifications</h1>
            <div className="bg-white rounded-xl p-8 border-2 border-gray-200 text-center">
              <p className="text-gray-600">Loading notifications...</p>
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <>

      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-3xl font-bold text-gray-900 mb-8">Notifications</h1>
          
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Notification List */}
            <div className="lg:col-span-1">
              <div className="bg-white rounded-xl border-2 border-gray-200 overflow-hidden">
                <div className="p-4 border-b-2 border-gray-200 bg-green-50">
                  <h2 className="text-lg font-semibold text-gray-900 flex items-center justify-between">
                    <span>Messages ({notifications.length})</span>
                    <button 
                      onClick={fetchNotifications}
                      className="text-green-600 hover:text-green-700 text-sm font-medium"
                    >
                      Refresh
                    </button>
                  </h2>
                </div>
                
                <div className="max-h-96 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="p-6 text-center text-gray-500">
                      <Bell size={32} className="mx-auto mb-3 text-gray-400" />
                      <p className="text-gray-600">No notifications yet</p>
                      <p className="text-sm text-gray-500 mt-1">
                        Your notifications will appear here when you apply for jobs.
                      </p>
                    </div>
                  ) : (
                    notifications.map((notification) => (
                      <div
                        key={notification.NotificationID}
                        onClick={() => handleNotificationClick(notification)}
                        className={`p-4 border-b border-gray-100 cursor-pointer ${
                          selectedNotification?.NotificationID === notification.NotificationID
                            ? 'bg-green-50 border-l-4 border-l-green-400'
                            : 'hover:bg-gray-50'
                        } ${!notification.Viewed ? 'bg-blue-50 border-l-4 border-l-blue-400' : ''}`}
                      >
                        <div className="flex items-start gap-3">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                            !notification.Viewed ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-400'
                          }`}>
                            <Bell size={18} />
                          </div>
                          
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between mb-1">
                              <h3 className={`font-semibold truncate ${
                                !notification.Viewed ? 'text-gray-900' : 'text-gray-600'
                              }`}>
                                {notification.Title}
                              </h3>
                              {!notification.Viewed && (
                                <span className="w-2 h-2 bg-green-500 rounded-full flex-shrink-0 ml-2"></span>
                              )}
                            </div>
                            
                            <p className="text-sm text-gray-600 line-clamp-2 mb-2">
                              {notification.Message}
                            </p>
                            
                            <div className="flex items-center gap-2 text-xs text-gray-500">
                              <Calendar size={12} />
                              <span>{formatDate(notification.Date)}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Notification Details */}
            <div className="lg:col-span-2">
              <div className="bg-white rounded-xl border-2 border-gray-200 h-full">
                {selectedNotification ? (
                  <div className="p-6">
                    <div className="flex items-center justify-between mb-6">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                          <Bell size={20} className="text-green-600" />
                        </div>
                        <div>
                          <h2 className="text-xl font-bold text-gray-900">
                            {selectedNotification.Title}
                          </h2>
                          <div className="flex items-center gap-2 text-sm text-gray-500 mt-1">
                            <Calendar size={14} />
                            <span>{formatDate(selectedNotification.Date)}</span>
                            <span className={`px-2 py-1 rounded-full text-xs ${
                              selectedNotification.Viewed 
                                ? 'bg-green-100 text-green-800' 
                                : 'bg-blue-100 text-blue-800'
                            }`}>
                              {selectedNotification.Viewed ? 'Viewed' : 'New'}
                            </span>
                          </div>
                        </div>
                      </div>
                      
                      {/* Mark as Read Button */}
                      {!selectedNotification.Viewed && (
                        <button
                          onClick={() => handleMarkAsRead(selectedNotification)}
                          className="flex items-center gap-2 px-4 py-2 bg-green-300 text-gray-900 rounded-lg border-2 border-gray-900 hover:bg-gray-900 hover:text-white font-medium"
                        >
                          <Eye size={16} />
                          Mark as Read
                        </button>
                      )}
                    </div>

                    <div className="prose max-w-none">
                      <div className="bg-gray-50 rounded-lg p-4 mb-6 border border-gray-200">
                        <p className="text-gray-700 text-lg leading-relaxed">
                          {selectedNotification.Message}
                        </p>
                      </div>

                      {!selectedNotification.Viewed && (
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                          <div className="flex items-center gap-2 text-blue-800">
                            <span className="font-medium">This notification will expire in 3 days</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="p-8 text-center h-full flex items-center justify-center">
                    <div>
                      <Bell size={48} className="mx-auto mb-4 text-gray-400" />
                      <h3 className="text-lg font-semibold text-gray-900 mb-2">No Notification Selected</h3>
                      <p className="text-gray-600">Select a notification from the list to view its details</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default Job_Seeker_Notification;