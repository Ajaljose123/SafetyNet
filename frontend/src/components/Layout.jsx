import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLocation, Link, useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import { 
    Search, 
    Bell, 
    Moon, 
    Sun, 
    ChevronDown, 
    LogOut, 
    User, 
    AlertTriangle,
    Menu,
    Shield
} from 'lucide-react';
import api from '../services/api';

const Layout = ({ children }) => {
    const { user, logout } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();
    
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
    const [isDarkMode, setIsDarkMode] = useState(false);
    const [showProfileDropdown, setShowProfileDropdown] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);
    const [hasActiveEmergency, setHasActiveEmergency] = useState(false);

    const isPublicPage = ['/', '/login', '/register'].includes(location.pathname);

    useEffect(() => {
        if (!user) return;
        
        const fetchUnreadCount = async () => {
            try {
                const { data } = await api.get('/notifications');
                const count = (data || []).filter(n => !n.isRead).length;
                setUnreadCount(count);
            } catch (error) {
                console.error('Failed to fetch notifications', error);
            }
        };

        const fetchEmergencyAlerts = async () => {
            try {
                const { data } = await api.get('/alerts');
                const activeAlerts = (data || []).filter(alert => alert.status === 'Active');
                setHasActiveEmergency(activeAlerts.length > 0);
            } catch (error) {
                console.error('Failed to fetch emergency alerts', error);
            }
        };

        fetchUnreadCount();
        fetchEmergencyAlerts();

        const notificationInterval = setInterval(fetchUnreadCount, 30000);
        const emergencyInterval = setInterval(fetchEmergencyAlerts, 10000);

        return () => {
            clearInterval(notificationInterval);
            clearInterval(emergencyInterval);
        };
    }, [user]);

    const handleLogout = async () => {
        try {
            await logout();
            navigate('/login');
        } catch (error) {
            console.error('Logout error:', error);
            navigate('/login');
        }
    };

    // Helper to get page title based on path
    const getPageTitle = () => {
        switch (location.pathname) {
            case '/overview': return 'System Overview';
            case '/ai-reports': return 'AI Reports';
            case '/dashboard': 
                return user?.role === 'citizen' ? 'Home' : 'Live Incident Map';
            case '/report': return 'Report Incident';
            case '/alerts': return 'Emergency Alerts';
            case '/users': return 'User Management';
            case '/notifications': return 'Notifications';
            case '/profile': return 'Profile Settings';
            case '/nearby-help': return 'Nearby Help';
            default: 
                if (location.pathname.includes('/workflow')) return 'Incident Workflow';
                return 'SafetyNet';
        }
    };

    if (isPublicPage || !user) {
        return (
            <div className={`min-h-screen ${isDarkMode ? 'dark bg-slate-900 text-white' : 'bg-slate-50 text-slate-900'}`}>
                {/* Public Navbar */}
                <nav className={`h-16 px-6 flex items-center justify-between border-b ${isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'} sticky top-0 z-50`}>
                    <Link to="/" className="flex items-center gap-2">
                        <Shield className="w-6 h-6 text-blue-600" />
                        <span className="text-xl font-bold tracking-tight">SafetyNet</span>
                    </Link>
                    
                    <div className="flex items-center gap-4">
                        <button 
                            onClick={() => setIsDarkMode(!isDarkMode)}
                            className={`p-2 rounded-full transition-colors ${
                                isDarkMode ? 'text-slate-400 hover:bg-slate-800' : 'text-slate-500 hover:bg-slate-100'
                            }`}
                        >
                            {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                        </button>
                        <Link to="/login" className="text-sm font-medium hover:text-blue-600 transition-colors">Login</Link>
                        <Link to="/register" className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-blue-700 transition-all">
                            Register
                        </Link>
                    </div>
                </nav>

                <div className={location.pathname === '/' ? "" : "max-w-7xl mx-auto py-6 sm:px-6 lg:px-8"}>
                    {children}
                </div>
            </div>
        );
    }

    return (
        <div className={`flex h-screen overflow-hidden ${isDarkMode ? 'dark bg-slate-900 text-white' : 'bg-slate-50 text-slate-900'}`}>
            <Sidebar isCollapsed={isSidebarCollapsed} setIsCollapsed={setIsSidebarCollapsed} />
            
            <div className="flex-1 flex flex-col w-full">
                {/* Top Navbar */}
                <header className={`h-16 px-6 flex items-center justify-between border-b ${isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'} shadow-sm z-[2000]`}>
                    
                    {/* Left: Mobile Menu & Page Title */}
                    <div className="flex items-center gap-4">
                        <button 
                            className="md:hidden p-2 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700"
                            onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                        >
                            <Menu className="w-5 h-5" />
                        </button>
                        <h1 className="text-xl font-semibold tracking-tight">{getPageTitle()}</h1>
                    </div>

        

                    {/* Right: Actions & Profile */}
                    <div className="flex items-center gap-3 md:gap-5">
                        
                        {/* Emergency Alerts Button */}
                        <Link 
                            to="/alerts" 
                            className={`relative p-2 rounded-full transition-colors ${
                                hasActiveEmergency 
                                ? 'text-red-500 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 animate-pulse' 
                                : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700'
                            }`}
                        >
                            <AlertTriangle className="w-5 h-5" />
                            {hasActiveEmergency && (
                                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full animate-ping"></span>
                            )}
                        </Link>

                        {/* Notifications */}
                        <Link to="/notifications" className={`relative p-2 rounded-full transition-colors ${
                            isDarkMode ? 'text-slate-400 hover:bg-slate-700' : 'text-slate-500 hover:bg-slate-100'
                        }`}>
                            <Bell className="w-5 h-5" />
                            {unreadCount > 0 && (
                                <span className="absolute top-0 right-0 bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full border-2 border-white dark:border-slate-800">
                                    {unreadCount > 9 ? '9+' : unreadCount}
                                </span>
                            )}
                        </Link>

                        {/* Theme Toggle */}
                        <button 
                            onClick={() => setIsDarkMode(!isDarkMode)}
                            className={`p-2 rounded-full transition-colors ${
                                isDarkMode ? 'text-slate-400 hover:bg-slate-700' : 'text-slate-500 hover:bg-slate-100'
                            }`}
                        >
                            {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                        </button>

                        {/* User Profile Dropdown */}
                        <div className={`relative ${showProfileDropdown ? 'z-[1001]' : ''}`}>
                            <button 
                                onClick={() => setShowProfileDropdown(!showProfileDropdown)}
                                className="flex items-center gap-3 pl-2 pr-1 py-1 rounded-full hover:bg-slate-100 transition-colors"
                            >
                                <div className="hidden md:flex flex-col items-end">
                                    <span className="text-sm font-medium leading-none">{user.name}</span>
                                    <span className="text-xs text-slate-500 capitalize mt-1">{user.role}</span>
                                </div>
                                <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center font-semibold text-sm shadow-sm">
                                    {user.name?.charAt(0).toUpperCase()}
                                </div>
                                <ChevronDown className="w-4 h-4 text-slate-400" />
                            </button>

                            {/* Dropdown Menu */}
                            {showProfileDropdown && (
                                <div className={`absolute right-0 mt-2 w-52 rounded-xl shadow-xl border py-1 z-[1000] ${isDarkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'} animate-in fade-in zoom-in duration-200`}>
                                    <div className={`px-4 py-3 border-b ${isDarkMode ? 'border-slate-700' : 'border-slate-200'}`}>
                                        <p className="text-sm font-bold truncate">{user.name}</p>
                                        <p className={`text-xs truncate ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>{user.email}</p>
                                        <span className={`inline-block mt-2 text-[10px] uppercase tracking-wider font-black px-2 py-0.5 rounded-md ${
                                            isDarkMode ? 'bg-blue-900/40 text-blue-400 border border-blue-800/50' : 'bg-blue-50 text-blue-700 border border-blue-100'
                                        }`}>
                                            {user.role}
                                        </span>
                                    </div>
                                    <Link 
                                        to="/profile" 
                                        onClick={() => setShowProfileDropdown(false)}
                                        className={`flex items-center gap-2 px-4 py-2.5 text-sm transition-colors ${
                                            isDarkMode ? 'hover:bg-slate-700/50 text-slate-300' : 'hover:bg-slate-50 text-slate-700'
                                        }`}
                                    >
                                        <User className={`w-4 h-4 ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`} />
                                        Profile Settings
                                    </Link>
                                    <button 
                                        onClick={handleLogout}
                                        className={`w-full flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors border-t ${
                                            isDarkMode ? 'border-slate-700 hover:bg-red-900/10 text-red-400' : 'border-slate-100 hover:bg-red-50 text-red-600'
                                        }`}
                                    >
                                        <LogOut className="w-4 h-4" />
                                        Logout
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </header>

                {/* Main Content Area */}
                <main className={`flex-1 overflow-y-auto p-6 ${isDarkMode ? 'bg-slate-900' : 'bg-slate-50'}`}>
                    <div className="max-w-7xl mx-auto">
                        {children}
                    </div>
                </main>
            </div>
        </div>
    );
};

export default Layout;
