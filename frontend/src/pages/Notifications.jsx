import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { Bell, Check, CheckCheck, AlertCircle, Info, Mail } from 'lucide-react';
import { toast } from 'react-toastify';

const Notifications = () => {
    const [notifications, setNotifications] = useState([]);
    const navigate = useNavigate();

    const fetchNotifications = async () => {
        try {
            const { data } = await api.get('/notifications');
            setNotifications(data);
        } catch (error) {
            console.error(error);
        }
    };

    useEffect(() => {
        const load = async () => {
            await fetchNotifications();
        };
        load();
    }, []);

    const markRead = async (id) => {
        try {
            await api.put(`/notifications/${id}/read`);
            fetchNotifications();
        } catch (error) {
            console.error(error);
        }
    };

    const markAllRead = async () => {
        try {
            await api.put('/notifications/read-all');
            fetchNotifications();
        } catch (error) {
            console.error(error);
        }
    };

    const handleNotificationClick = (notif) => {
        if (!notif.relatedId) {
            toast.info('This is an older notification and does not have a direct link to the case. This feature will work for all new notifications.');
            if (!notif.isRead) markRead(notif._id);
            return;
        }

        if (notif.type === 'Emergency Alert') {
            navigate(`/alerts?alertId=${notif.relatedId}`);
        } else {
            navigate(`/dashboard?incidentId=${notif.relatedId}`);
        }

        if (!notif.isRead) {
            markRead(notif._id);
        }
    };

    const unreadCount = notifications.filter(n => !n.isRead).length;

    const getNotificationIcon = (type) => {
        switch (type) {
            case 'Emergency Alert':
                return <AlertCircle className="w-5 h-5 text-red-600" />;
            case 'Incident Update':
                return <Info className="w-5 h-5 text-blue-600" />;
            default:
                return <Mail className="w-5 h-5 text-gray-600" />;
        }
    };

    const getGradientBg = (type) => {
        switch (type) {
            case 'Emergency Alert':
                return 'from-red-50 to-red-100/50 border-red-200';
            case 'Incident Update':
                return 'from-blue-50 to-blue-100/50 border-blue-200';
            default:
                return 'from-gray-50 to-gray-100/50 border-gray-200';
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-50 to-white py-8 px-4">
            <div className="max-w-3xl mx-auto">
                {/* Header */}
                <div className="bg-white rounded-2xl shadow-lg p-6 mb-6 border border-gray-100">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="relative">
                                <Bell className="w-8 h-8 text-indigo-600" />
                                {unreadCount > 0 && (
                                    <span className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center animate-pulse">
                                        {unreadCount > 9 ? '9+' : unreadCount}
                                    </span>
                                )}
                            </div>
                            <div>
                                <h2 className="text-2xl font-bold text-gray-900">Notifications</h2>
                                <p className="text-sm text-gray-500">
                                    {unreadCount === 0 ? 'All caught up!' : `${unreadCount} unread message${unreadCount > 1 ? 's' : ''}`}
                                </p>
                            </div>
                        </div>
                        {unreadCount > 0 && (
                            <button
                                onClick={markAllRead}
                                className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl text-sm font-semibold hover:from-indigo-700 hover:to-purple-700 transition-all shadow-md hover:shadow-lg transform hover:-translate-y-0.5"
                            >
                                <CheckCheck className="w-4 h-4" />
                                Mark All Read
                            </button>
                        )}
                    </div>
                </div>

                {/* Notifications List */}
                <div className="space-y-3">
                    {notifications.map((notif) => (
                        <div 
                            key={notif._id} 
                            onClick={() => handleNotificationClick(notif)}
                            className={`group relative overflow-hidden rounded-2xl border transition-all duration-300 ${notif.relatedId ? 'cursor-pointer hover:shadow-lg hover:-translate-y-0.5' : ''} ${
                                notif.isRead 
                                    ? 'bg-white border-gray-200 opacity-75' 
                                    : `bg-gradient-to-br ${getGradientBg(notif.type)} border-l-4`
                            }`}
                        >
                            {/* Unread indicator */}
                            {!notif.isRead && (
                                <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-indigo-500 to-purple-500"></div>
                            )}
                            
                            <div className="p-5">
                                <div className="flex items-start gap-4">
                                    {/* Icon */}
                                    <div className={`flex-shrink-0 w-12 h-12 rounded-xl flex items-center justify-center ${
                                        notif.isRead ? 'bg-gray-100' : 'bg-white shadow-md'
                                    }`}>
                                        {getNotificationIcon(notif.type)}
                                    </div>
                                    
                                    {/* Content */}
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 mb-2 flex-wrap">
                                            <h4 className={`font-semibold text-base truncate ${
                                                notif.isRead ? 'text-gray-600' : 'text-gray-900'
                                            }`}>
                                                {notif.title}
                                            </h4>
                                            <span className={`text-xs px-2.5 py-1 rounded-full font-medium whitespace-nowrap ${
                                                notif.type === 'Emergency Alert' ? 'bg-red-100 text-red-700' :
                                                notif.type === 'System Message' ? 'bg-gray-100 text-gray-600' :
                                                'bg-blue-100 text-blue-700'
                                            }`}>
                                                {notif.type}
                                            </span>
                                            {!notif.isRead && (
                                                <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 font-medium">
                                                    New
                                                </span>
                                            )}
                                        </div>
                                        <p className={`text-sm leading-relaxed ${
                                            notif.isRead ? 'text-gray-500' : 'text-gray-700'
                                        }`}>
                                            {notif.message}
                                        </p>
                                        <div className="flex items-center gap-2 mt-3">
                                            <span className={`text-xs ${
                                                notif.isRead ? 'text-gray-400' : 'text-gray-500'
                                            }`}>
                                                {new Date(notif.createdAt).toLocaleDateString('en-US', { 
                                                    month: 'short', 
                                                    day: 'numeric', 
                                                    hour: '2-digit', 
                                                    minute: '2-digit' 
                                                })}
                                            </span>
                                        </div>
                                    </div>
                                    
                                    {/* Mark as read button */}
                                    {!notif.isRead && (
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                markRead(notif._id);
                                            }}
                                            className="flex-shrink-0 p-2.5 text-gray-400 hover:text-white hover:bg-green-500 rounded-xl transition-all duration-200 hover:shadow-md"
                                            title="Mark as read"
                                        >
                                            <Check className="w-5 h-5" />
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                    
                    {/* Empty state */}
                    {notifications.length === 0 && (
                        <div className="text-center py-16 bg-white rounded-2xl border-2 border-dashed border-gray-200 shadow-sm">
                            <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-br from-indigo-100 to-purple-100 rounded-full mb-4">
                                <Bell className="h-10 w-10 text-indigo-600" />
                            </div>
                            <h3 className="text-lg font-semibold text-gray-900 mb-2">No Notifications</h3>
                            <p className="text-gray-500 max-w-sm mx-auto">
                                You're all caught up! When you receive notifications, they'll appear here.
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Notifications;
