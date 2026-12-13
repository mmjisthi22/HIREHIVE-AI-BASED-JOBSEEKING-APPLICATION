import React, { useState, useEffect, useCallback } from 'react';
import { Bell, Calendar, Eye, RefreshCw, CheckCheck, AlertCircle } from 'lucide-react';
import { useAuth } from '../contexts/useAuth';
import { useToast } from '../contexts/useToast';
import { supabase, supabaseConfigError } from '../supabaseClient';
import { formatDate } from '../utils/sanitize';
import LoadingSpinner from '../components/LoadingSpinner';

function Job_Seeker_Notification() {
  const { user } = useAuth();
  const toast = useToast();

  const [jobSeekerId, setJobSeekerId] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [selectedNotification, setSelectedNotification] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [markingAll, setMarkingAll] = useState(false);

  const loadNotifications = useCallback(async (runCleanup = false) => {
    if (!user) return;
    if (!supabase) {
      setError(supabaseConfigError || 'Database connection is not configured.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data: seeker, error: seekerErr } = await supabase
        .from('Job_Seekers')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();

      if (seekerErr) throw seekerErr;
      if (!seeker) {
        setNotifications([]);
        setSelectedNotification(null);
        return;
      }

      setJobSeekerId(seeker.id);

      // Clean up expired notifications (> 3 days old) before fetching once
      if (runCleanup) {
        const threeDaysAgo = new Date();
        threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
        const { error: cleanupErr } = await supabase
          .from('Notifications')
          .delete()
          .eq('Job_Seeker_id', seeker.id)
          .lt('Date', threeDaysAgo.toISOString());

        if (cleanupErr) {
          console.error('Old notification cleanup warning:', cleanupErr);
        }
      }

      const { data, error: notifErr } = await supabase
        .from('Notifications')
        .select('*')
        .eq('Job_Seeker_id', seeker.id)
        .order('Date', { ascending: false });

      if (notifErr) throw notifErr;

      const list = data || [];
      setNotifications(list);
      setSelectedNotification((prev) => {
        if (!list.length) return null;
        if (prev) {
          const matching = list.find((n) => n.NotificationID === prev.NotificationID);
          if (matching) return matching;
        }
        return list[0];
      });
    } catch (err) {
      console.error('Error loading notifications:', err);
      setError('Unable to load notifications right now.');
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadNotifications(true);
  }, [loadNotifications]);

  const handleMarkAsRead = async (notification) => {
    if (!notification || notification.Viewed || !supabase) return;

    try {
      const { error: updateErr } = await supabase
        .from('Notifications')
        .update({ Viewed: true })
        .eq('NotificationID', notification.NotificationID);

      if (updateErr) throw updateErr;

      setNotifications((prev) =>
        prev.map((n) =>
          n.NotificationID === notification.NotificationID ? { ...n, Viewed: true } : n
        )
      );
      setSelectedNotification((prev) =>
        prev?.NotificationID === notification.NotificationID ? { ...prev, Viewed: true } : prev
      );
      toast.success('Notification marked as read.');
    } catch (err) {
      console.error('Error updating notification:', err);
      toast.error('Failed to mark notification as read.');
    }
  };

  const handleMarkAllAsRead = async () => {
    if (!jobSeekerId || !supabase) return;
    setMarkingAll(true);
    try {
      const { error: updateErr } = await supabase
        .from('Notifications')
        .update({ Viewed: true })
        .eq('Job_Seeker_id', jobSeekerId)
        .eq('Viewed', false);

      if (updateErr) throw updateErr;

      setNotifications((prev) => prev.map((n) => ({ ...n, Viewed: true })));
      setSelectedNotification((prev) => (prev ? { ...prev, Viewed: true } : null));
      toast.success('All notifications marked as read.');
    } catch (err) {
      console.error('Error marking all notifications as read:', err);
      toast.error('Unable to mark all notifications as read.');
    } finally {
      setMarkingAll(false);
    }
  };

  const unreadCount = notifications.filter((n) => !n.Viewed).length;

  if (loading) {
    return <LoadingSpinner fullScreen message="Loading notifications..." />;
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-gray-50 py-6 sm:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Notifications</h1>
            <p className="text-sm text-gray-600 mt-1">
              Stay updated on your application statuses and interview invitations.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllAsRead}
                disabled={markingAll}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:border-gray-900 hover:text-gray-900 transition-colors disabled:opacity-50"
              >
                <CheckCheck size={16} />
                Mark all read ({unreadCount})
              </button>
            )}
            <button
              type="button"
              onClick={() => loadNotifications(false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors"
            >
              <RefreshCw size={15} />
              Refresh
            </button>
          </div>
        </div>

        {error ? (
          <div className="bg-white rounded-xl border border-red-200 p-8 text-center">
            <AlertCircle size={36} className="text-red-500 mx-auto mb-3" />
            <p className="text-sm text-gray-700 mb-4">{error}</p>
            <button
              type="button"
              onClick={() => loadNotifications(false)}
              className="px-4 py-2 bg-gray-900 text-white rounded-lg text-sm font-medium"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Notification List */}
            <div className="lg:col-span-1">
              <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-2xs">
                <div className="px-4 py-3.5 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-gray-900">
                    Inbox ({notifications.length})
                  </h2>
                  {unreadCount > 0 && (
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-green-100 text-green-800">
                      {unreadCount} new
                    </span>
                  )}
                </div>

                <div className="max-h-[28rem] overflow-y-auto scrollbar-custom divide-y divide-gray-100">
                  {notifications.length === 0 ? (
                    <div className="p-8 text-center text-gray-500">
                      <Bell size={32} className="mx-auto mb-3 text-gray-300" />
                      <p className="text-sm font-medium text-gray-700">No notifications yet</p>
                      <p className="text-xs text-gray-500 mt-1">
                        Updates appear here when you apply or when employers respond.
                      </p>
                    </div>
                  ) : (
                    notifications.map((notification) => {
                      const isSelected =
                        selectedNotification?.NotificationID === notification.NotificationID;
                      const isUnread = !notification.Viewed;

                      return (
                        <button
                          key={notification.NotificationID}
                          type="button"
                          onClick={() => setSelectedNotification(notification)}
                          className={`w-full text-left p-4 transition-colors border-l-4 ${
                            isSelected
                              ? 'bg-green-50/80 border-l-green-600'
                              : isUnread
                                ? 'bg-blue-50/50 border-l-blue-500 hover:bg-blue-50'
                                : 'bg-white border-l-transparent hover:bg-gray-50'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <div
                              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                                isUnread
                                  ? 'bg-green-100 text-green-700'
                                  : 'bg-gray-100 text-gray-400'
                              }`}
                            >
                              <Bell size={16} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2 mb-1">
                                <h3
                                  className={`text-sm truncate ${
                                    isUnread ? 'font-bold text-gray-900' : 'font-medium text-gray-700'
                                  }`}
                                >
                                  {notification.Title}
                                </h3>
                                {isUnread && (
                                  <span className="w-2 h-2 bg-green-600 rounded-full shrink-0" />
                                )}
                              </div>
                              <p className="text-xs text-gray-600 line-clamp-2 mb-1.5">
                                {notification.Message}
                              </p>
                              <div className="flex items-center gap-1.5 text-[11px] text-gray-500">
                                <Calendar size={11} />
                                <span>
                                  {formatDate(notification.Date, {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </div>
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            {/* Notification Detail Pane */}
            <div className="lg:col-span-2">
              <div className="bg-white rounded-xl border border-gray-200 shadow-2xs min-h-[20rem] flex flex-col">
                {selectedNotification ? (
                  <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 mb-5 border-b border-gray-100">
                        <div className="flex items-start gap-3">
                          <div className="w-11 h-11 bg-green-100 rounded-full flex items-center justify-center shrink-0">
                            <Bell size={20} className="text-green-700" />
                          </div>
                          <div>
                            <h2 className="text-lg sm:text-xl font-bold text-gray-900">
                              {selectedNotification.Title}
                            </h2>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 mt-1">
                              <span className="inline-flex items-center gap-1">
                                <Calendar size={13} />
                                {formatDate(selectedNotification.Date, {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full font-semibold ${
                                  selectedNotification.Viewed
                                    ? 'bg-green-100 text-green-800'
                                    : 'bg-blue-100 text-blue-800'
                                }`}
                              >
                                {selectedNotification.Viewed ? 'Read' : 'Unread'}
                              </span>
                            </div>
                          </div>
                        </div>

                        {!selectedNotification.Viewed && (
                          <button
                            type="button"
                            onClick={() => handleMarkAsRead(selectedNotification)}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#87ED82] text-gray-900 rounded-lg border border-gray-900 hover:bg-gray-900 hover:text-white transition-colors text-sm font-semibold shrink-0"
                          >
                            <Eye size={16} />
                            Mark as Read
                          </button>
                        )}
                      </div>

                      <div className="bg-gray-50 rounded-xl p-5 border border-gray-100 mb-5">
                        <p className="text-gray-800 text-sm sm:text-base leading-relaxed">
                          {selectedNotification.Message}
                        </p>
                      </div>
                    </div>

                    <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-3 text-xs sm:text-sm text-blue-800">
                      Notifications are retained for 3 days before automatic cleanup.
                    </div>
                  </div>
                ) : (
                  <div className="p-8 text-center flex-1 flex flex-col items-center justify-center">
                    <Bell size={40} className="mb-3 text-gray-300" />
                    <h3 className="text-base font-semibold text-gray-900 mb-1">
                      No Notification Selected
                    </h3>
                    <p className="text-sm text-gray-500">
                      Select a notification from the inbox to view its full message.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default Job_Seeker_Notification;
