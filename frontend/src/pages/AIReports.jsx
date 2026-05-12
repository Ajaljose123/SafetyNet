import { useEffect, useMemo, useState } from 'react';
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    PieChart,
    Pie,
    Cell,
    LineChart,
    Line,
    Legend,
} from 'recharts';
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import {
    BrainCircuit,
    ChevronLeft,
    ChevronRight,
    Flame,
    MapPinned,
    CheckCircle2,
    TrendingUp,
    Building2,
    Filter,
    RefreshCw,
    ShieldAlert,
    Activity,
    Clock,
    Target,
    Lightbulb,
    X,
} from 'lucide-react';
import { toast } from 'react-toastify';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const COLORS = ['#2563eb', '#16a34a', '#f97316', '#dc2626', '#7c3aed', '#0891b2', '#ca8a04'];
const DEPARTMENTS = ['Police', 'Fire Station', 'Medical', 'Food', 'Social Worker'];
const INCIDENT_TYPES = ['Theft', 'Assault', 'Accident', 'Fire', 'Medical', 'Food'];
const STATUS_OPTIONS = [
    { value: '', label: 'All statuses' },
    { value: 'solved', label: 'Solved' },
    { value: 'pending', label: 'Pending' },
    { value: 'Reported', label: 'Reported' },
    { value: 'Assigned', label: 'Assigned' },
    { value: 'In Progress', label: 'In Progress' },
    { value: 'Resolved', label: 'Resolved' },
];

const reportMenu = [
    { id: 'frequency', label: 'Frequently Occurring Incidents', icon: Flame },
    { id: 'locations', label: 'Dangerous Locations Detection', icon: MapPinned },
    { id: 'reported', label: 'Most Reported Cases by Location', icon: ShieldAlert },
    { id: 'prediction', label: 'Incident Trend Prediction', icon: TrendingUp },
    { id: 'departments', label: 'Department-wise Analysis', icon: Building2 },
];

const emptyReport = {
    kpis: { total: 0, solved: 0, pending: 0, emergency: 0, successRate: 0 },
    frequency: [],
    typeDistribution: [],
    hotspots: [],
    mostReportedByLocation: [],
    trend: [],
    prediction: {},
    departments: [],
    workerPerformance: [],
    topRatedWorkers: [],
    perfectAuthority: null,
    recommendations: [],
    scope: {},
};

const extractPlaceName = (location) => {
    if (!location) return '';
    // Split by comma and filter out postal codes (numeric strings)
    const parts = location.split(',').map(part => part.trim());
    // Find the last part that's not purely numeric
    for (let i = parts.length - 1; i >= 0; i--) {
        if (!/^\d+$/.test(parts[i])) {
            return parts[i];
        }
    }
    return location;
};

const StatCard = ({ label, value, helper, icon, tone = 'blue' }) => {
    const tones = {
        blue: 'bg-gradient-to-br from-blue-50 to-blue-100/50 text-blue-700 border-blue-200 shadow-sm shadow-blue-100/50',
        green: 'bg-gradient-to-br from-emerald-50 to-emerald-100/50 text-emerald-700 border-emerald-200 shadow-sm shadow-emerald-100/50',
        amber: 'bg-gradient-to-br from-amber-50 to-amber-100/50 text-amber-700 border-amber-200 shadow-sm shadow-amber-100/50',
        red: 'bg-gradient-to-br from-red-50 to-red-100/50 text-red-700 border-red-200 shadow-sm shadow-red-100/50',
    };

    return (
        <div className={`bg-white border ${tones[tone]} rounded-xl p-5 hover:shadow-lg transition-all duration-300`}>
            <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                    <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider">{label}</p>
                    <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
                    {helper && <p className="mt-1.5 text-xs text-slate-500 font-medium">{helper}</p>}
                </div>
                <span className={`p-3 rounded-xl bg-gradient-to-br ${tones[tone]} border`}>
                    {icon}
                </span>
            </div>
        </div>
    );
};

const Panel = ({ id, title, children, action }) => (
    <section id={id} className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm hover:shadow-md transition-all duration-300">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
            <h2 className="text-xl font-bold text-slate-900">{title}</h2>
            {action}
        </div>
        {children}
    </section>
);

const EmptyState = ({ text }) => (
    <div className="h-80 flex items-center justify-center border-2 border-dashed border-slate-300 rounded-xl bg-slate-50/50 text-sm text-slate-500 font-medium">
        {text}
    </div>
);

const AIReports = () => {
    const { user } = useAuth();
    const [report, setReport] = useState(emptyReport);
    const [loading, setLoading] = useState(true);
    const [menuCollapsed, setMenuCollapsed] = useState(false);
    const [activeSection, setActiveSection] = useState('frequency');
    const [filters, setFilters] = useState({
        dateFrom: '',
        dateTo: '',
        department: '',
        incidentType: '',
        status: '',
        radiusKm: '25',
    });
    const [showFilters, setShowFilters] = useState(false);

    const reportTitle = 'AI incident intelligence';
    const reportSubtitle = 'Incident frequency, danger zones, solved-case performance, predictions, and department analytics.';

    const mapCenter = useMemo(() => {
        const firstHotspot = report.hotspots.find((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng));
        if (firstHotspot) return [firstHotspot.lat, firstHotspot.lng];
        if (Number.isFinite(user?.location?.lat) && Number.isFinite(user?.location?.lng)) {
            return [user.location.lat, user.location.lng];
        }
        return [10.8505, 76.2711];
    }, [report.hotspots, user]);

    const fetchReport = async () => {
        setLoading(true);
        try {
            const params = Object.fromEntries(
                Object.entries(filters).filter(([, value]) => value !== '')
            );
            const { data } = await api.get('/reports/ai', { params });
            setReport({ ...emptyReport, ...data });
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to generate AI report');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchReport();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleFilterChange = (event) => {
        const { name, value } = event.target;
        setFilters((current) => ({ ...current, [name]: value }));
    };

    const clearFilters = () => {
        setFilters({
            dateFrom: '',
            dateTo: '',
            department: '',
            incidentType: '',
            status: '',
            radiusKm: '25',
        });
    };

    const selectSection = (id) => {
        setActiveSection(id);
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    return (
        <div className="flex gap-6">
            <aside className={`hidden lg:flex shrink-0 flex-col bg-white border border-slate-200 rounded-xl h-[calc(100vh-8rem)] sticky top-0 transition-all duration-300 shadow-md ${menuCollapsed ? 'w-24' : 'w-72'}`}>
                <div className="h-20 px-4 flex items-center justify-between border-b border-slate-200 bg-gradient-to-r from-blue-50 to-slate-50">
                    <div className="flex items-center gap-3 min-w-0">
                        <span className="p-2.5 rounded-lg bg-gradient-to-br from-blue-600 to-blue-700 text-white shadow-lg shadow-blue-500/30">
                            <BrainCircuit className="w-5 h-5" />
                        </span>
                        {!menuCollapsed && (
                            <div className="min-w-0">
                                <p className="font-bold text-slate-900 truncate">AI Reports</p>
                                <p className="text-xs text-slate-500 capitalize font-medium">{user?.role} view</p>
                            </div>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={() => setMenuCollapsed((value) => !value)}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 hover:text-slate-700 transition-all"
                        aria-label="Toggle AI report menu"
                    >
                        {menuCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                    </button>
                </div>

                <nav className="p-4 space-y-2 flex-1 overflow-y-auto">
                    {reportMenu.map((item) => {
                        const Icon = item.icon;
                        const isActive = activeSection === item.id;
                        return (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => selectSection(item.id)}
                                title={menuCollapsed ? item.label : ''}
                                className={`w-full flex items-center gap-3 rounded-lg px-3 py-3.5 text-left text-sm font-medium transition-all duration-200 ${
                                    isActive 
                                        ? 'bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-lg shadow-blue-500/30' 
                                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                                }`}
                            >
                                <Icon className="w-5 h-5 shrink-0" />
                                {!menuCollapsed && <span className="leading-snug font-medium">{item.label}</span>}
                            </button>
                        );
                    })}
                </nav>
            </aside>

            <div className="flex-1 space-y-6 min-w-0 pb-6">
                <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl p-8 shadow-lg">
                    <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                        <div>
                            <div className="flex items-center gap-2 text-sm font-semibold text-blue-100 mb-3">
                                <BrainCircuit className="w-4 h-4" />
                                AI-POWERED INCIDENT INTELLIGENCE
                            </div>
                            <h1 className="text-4xl font-bold mb-3">{reportTitle}</h1>
                            <p className="text-blue-100 text-base leading-relaxed">{reportSubtitle}</p>
                        </div>
                        <div className="flex flex-wrap gap-3">
                            <button
                                type="button"
                                onClick={() => setShowFilters(true)}
                                className="inline-flex items-center justify-center gap-2 rounded-lg border border-blue-300 bg-white/20 backdrop-blur-sm px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/30 transition-all duration-200"
                            >
                                <Filter className="w-4 h-4" />
                                Filter
                            </button>
                            <button
                                type="button"
                                onClick={fetchReport}
                                className="inline-flex items-center justify-center gap-2 rounded-lg bg-white text-blue-700 px-4 py-2.5 text-sm font-semibold hover:bg-blue-50 disabled:opacity-60 transition-all duration-200 shadow-lg"
                                disabled={loading}
                            >
                                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                                Generate Report
                            </button>
                        </div>
                    </div>

                    {/* Filter Modal */}
                    {showFilters && (
                        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
                            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
                                <div className="flex items-center justify-between border-b border-slate-200 p-6 bg-gradient-to-r from-blue-50 to-slate-50">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2.5 rounded-lg bg-gradient-to-br from-blue-600 to-blue-700 text-white">
                                            <Filter className="w-4 h-4" />
                                        </div>
                                        <div>
                                            <h2 className="font-bold text-slate-900">Filter Reports</h2>
                                            <p className="text-xs text-slate-500 font-medium mt-0.5">Refine the AI incident intelligence data</p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => setShowFilters(false)}
                                        className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                                    >
                                        <X className="w-5 h-5" />
                                    </button>
                                </div>

                                <div className="p-6">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                        <label className="space-y-2">
                                            <span className="text-sm font-semibold text-slate-700">Date from</span>
                                            <input
                                                name="dateFrom"
                                                type="date"
                                                value={filters.dateFrom}
                                                onChange={handleFilterChange}
                                                className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all"
                                            />
                                        </label>
                                        <label className="space-y-2">
                                            <span className="text-sm font-semibold text-slate-700">Date to</span>
                                            <input
                                                name="dateTo"
                                                type="date"
                                                value={filters.dateTo}
                                                onChange={handleFilterChange}
                                                className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all"
                                            />
                                        </label>
                                        {user?.role !== 'authority' && (
                                            <label className="space-y-2">
                                                <span className="text-sm font-semibold text-slate-700">Department</span>
                                                <select
                                                    name="department"
                                                    value={filters.department}
                                                    onChange={handleFilterChange}
                                                    className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all bg-white"
                                                >
                                                    <option value="">All departments</option>
                                                    {DEPARTMENTS.map((department) => (
                                                        <option key={department} value={department}>{department}</option>
                                                    ))}
                                                </select>
                                            </label>
                                        )}
                                        <label className="space-y-2">
                                            <span className="text-sm font-semibold text-slate-700">Incident type</span>
                                            <select
                                                name="incidentType"
                                                value={filters.incidentType}
                                                onChange={handleFilterChange}
                                                className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all bg-white"
                                            >
                                                <option value="">All types</option>
                                                {INCIDENT_TYPES.map((type) => (
                                                    <option key={type} value={type}>{type}</option>
                                                ))}
                                            </select>
                                        </label>
                                        <label className="space-y-2">
                                            <span className="text-sm font-semibold text-slate-700">Status</span>
                                            <select
                                                name="status"
                                                value={filters.status}
                                                onChange={handleFilterChange}
                                                className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all bg-white"
                                            >
                                                {STATUS_OPTIONS.map((status) => (
                                                    <option key={status.value} value={status.value}>{status.label}</option>
                                                ))}
                                            </select>
                                        </label>
                                        <label className="space-y-2">
                                            <span className="text-sm font-semibold text-slate-700">Radius km</span>
                                            <input
                                                name="radiusKm"
                                                type="number"
                                                min="1"
                                                max="100"
                                                value={filters.radiusKm}
                                                onChange={handleFilterChange}
                                                className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all"
                                            />
                                        </label>
                                    </div>
                                </div>

                                <div className="border-t border-slate-200 p-6 bg-slate-50/50 flex items-center justify-end gap-3">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            clearFilters();
                                            fetchReport();
                                            setShowFilters(false);
                                        }}
                                        className="px-4 py-2 text-sm font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-all"
                                    >
                                        Reset Filters
                                    </button>
                                    <div className="flex gap-3">
                                        <button
                                            type="button"
                                            onClick={() => setShowFilters(false)}
                                            className="px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-all"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                fetchReport();
                                                setShowFilters(false);
                                            }}
                                            className="px-6 py-2 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-blue-700 rounded-lg hover:shadow-lg hover:shadow-blue-500/30 transition-all"
                                        >
                                            Apply Filters
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-5">
                    <StatCard label="Total incidents" value={report.kpis.total} helper="In current report scope" icon={<Activity className="w-5 h-5" />} />
                    <StatCard label="Solved cases" value={report.kpis.solved} helper={`${report.kpis.successRate}% success rate`} icon={<CheckCircle2 className="w-5 h-5" />} tone="green" />
                    <StatCard label="Pending cases" value={report.kpis.pending} helper="Needs action or monitoring" icon={<Clock className="w-5 h-5" />} tone="amber" />
                    <StatCard label="Emergency cases" value={report.kpis.emergency} helper="High urgency signals" icon={<ShieldAlert className="w-5 h-5" />} tone="red" />
                    <StatCard label="Predicted next month" value={report.prediction.nextMonthEstimate ?? 0} helper={report.prediction.riskLevel || 'Stable'} icon={<Target className="w-5 h-5" />} />
                </div>

                <Panel id="frequency" title="Frequently Occurring Incidents">
                    {report.frequency.length ? (
                        <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
                            <div className="bg-gradient-to-br from-slate-50 to-white rounded-xl p-6 border border-slate-100">
                                <h3 className="text-sm font-bold text-slate-700 mb-4">Incident Frequency Distribution</h3>
                                <div className="h-96">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={report.frequency}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                                            <XAxis dataKey="type" stroke="#64748b" />
                                            <YAxis allowDecimals={false} stroke="#64748b" />
                                            <Tooltip 
                                                contentStyle={{ backgroundColor: '#f1f5f9', border: 'none', borderRadius: '8px', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}
                                            />
                                            <Bar dataKey="count" fill="#3b82f6" radius={[8, 8, 0, 0]} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                            <div className="bg-gradient-to-br from-slate-50 to-white rounded-xl p-6 border border-slate-100">
                                <h3 className="text-sm font-bold text-slate-700 mb-4">Type Distribution</h3>
                                <div className="h-96">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie data={report.typeDistribution} dataKey="value" nameKey="name" innerRadius={60} outerRadius={120} paddingAngle={2}>
                                                {report.typeDistribution.map((entry, index) => (
                                                    <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
                                                ))}
                                            </Pie>
                                            <Tooltip 
                                                contentStyle={{ backgroundColor: '#f1f5f9', border: 'none', borderRadius: '8px', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}
                                            />
                                            <Legend />
                                        </PieChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        </div>
                    ) : <EmptyState text="No incident frequency data for the selected filters." />}
                </Panel>

                <Panel id="locations" title="Dangerous Locations Detection">
                    {report.hotspots.length ? (
                        <div className="grid grid-cols-1 xl:grid-cols-[1.5fr_1fr] gap-8">
                            <div className="h-96 overflow-hidden rounded-xl border-2 border-slate-200 shadow-sm">
                                <MapContainer center={mapCenter} zoom={8} className="h-full w-full" scrollWheelZoom={false}>
                                    <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                                    {report.hotspots.filter((spot) => Number.isFinite(spot.lat) && Number.isFinite(spot.lng)).map((spot) => (
                                        <CircleMarker
                                            key={spot.location}
                                            center={[spot.lat, spot.lng]}
                                            radius={Math.max(12, Math.min(34, spot.riskScore * 4))}
                                            pathOptions={{ color: '#dc2626', fillColor: '#ef4444', fillOpacity: 0.35, weight: 2 }}
                                        >
                                            <Popup>
                                                <strong className="text-slate-900">{spot.location}</strong><br />
                                                <span className="text-xs text-slate-600">Risk: {spot.riskLevel}</span><br />
                                                <span className="text-xs text-slate-600">Incidents: {spot.incidents}</span>
                                            </Popup>
                                        </CircleMarker>
                                    ))}
                                </MapContainer>
                            </div>
                            <div className="space-y-3">
                                {report.hotspots.slice(0, 6).map((spot) => (
                                    <div key={spot.location} className="border border-slate-200 rounded-xl p-4 hover:shadow-md hover:border-slate-300 transition-all duration-200 bg-gradient-to-br from-slate-50 to-white">
                                        <div className="flex items-center justify-between gap-3">
                                            <p className="font-semibold text-slate-900">{spot.location}</p>
                                            <span className={`text-xs font-bold px-3 py-1.5 rounded-full whitespace-nowrap ${spot.riskLevel === 'High' ? 'bg-red-100 text-red-700' : spot.riskLevel === 'Moderate' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
                                                {spot.riskLevel}
                                            </span>
                                        </div>
                                        <p className="mt-2.5 text-sm text-slate-600"><span className="font-semibold">{spot.incidents}</span> incidents • Risk score <span className="font-semibold">{spot.riskScore}</span></p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : <EmptyState text="No dangerous location data available for this report." />}
                </Panel>

                <Panel id="reported" title="Most Reported Cases by Location">
                    {report.mostReportedByLocation.length ? (
                        <div className="bg-gradient-to-br from-slate-50 to-white rounded-xl p-6 border border-slate-100">
                            <div className="h-96">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={report.mostReportedByLocation}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                                        <XAxis dataKey="location" interval={0} angle={-12} textAnchor="end" height={70} stroke="#64748b" tickFormatter={extractPlaceName} />
                                        <YAxis allowDecimals={false} stroke="#64748b" />
                                        <Tooltip 
                                            contentStyle={{ backgroundColor: '#f1f5f9', border: 'none', borderRadius: '8px', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}
                                        />
                                        <Bar dataKey="count" name="Total Reports" fill="#3b82f6" radius={[8, 8, 0, 0]} />
                                        <Bar dataKey="successRate" name="Solve Rate %" fill="#10b981" radius={[8, 8, 0, 0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    ) : <EmptyState text="No report data for the selected scope." />}
                </Panel>

                <Panel id="prediction" title="Incident Trend Prediction">
                    <div className="grid grid-cols-1 xl:grid-cols-[1.5fr_1fr] gap-8">
                        {report.trend.length ? (
                            <div className="bg-gradient-to-br from-slate-50 to-white rounded-xl p-6 border border-slate-100">
                                <div className="h-96">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <LineChart data={report.trend}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                                            <XAxis dataKey="month" stroke="#64748b" />
                                            <YAxis allowDecimals={false} stroke="#64748b" />
                                            <Tooltip 
                                                contentStyle={{ backgroundColor: '#f1f5f9', border: 'none', borderRadius: '8px', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}
                                            />
                                            <Legend />
                                            <Line type="monotone" dataKey="incidents" stroke="#3b82f6" strokeWidth={3} dot={{ r: 5, fill: '#3b82f6' }} />
                                            <Line type="monotone" dataKey="solved" stroke="#10b981" strokeWidth={2.5} dot={{ r: 4, fill: '#10b981' }} />
                                            <Line type="monotone" dataKey="pending" stroke="#f59e0b" strokeWidth={2.5} dot={{ r: 4, fill: '#f59e0b' }} />
                                        </LineChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        ) : <EmptyState text="No trend data available." />}
                        <div className="space-y-4">
                            <div className="border border-slate-200 rounded-xl p-5 bg-gradient-to-br from-blue-50 to-white">
                                <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">Risk Level</p>
                                <p className="mt-2 text-3xl font-bold text-slate-900">{report.prediction.riskLevel || 'Stable'}</p>
                            </div>
                            <div className="border border-slate-200 rounded-xl p-5 bg-gradient-to-br from-amber-50 to-white">
                                <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">Likely Incident Type</p>
                                <p className="mt-2 text-lg font-bold text-slate-900">{report.prediction.likelyIncidentType || 'Insufficient data'}</p>
                            </div>
                            <div className="border border-slate-200 rounded-xl p-5 bg-gradient-to-br from-red-50 to-white">
                                <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">Watch Location</p>
                                <p className="mt-2 text-lg font-bold text-slate-900">{report.prediction.watchLocation || 'No hotspot detected'}</p>
                            </div>
                        </div>
                    </div>
                </Panel>

                <Panel id="departments" title="Department-wise Analysis">
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-8">
                        <div className="bg-gradient-to-br from-blue-50 to-white rounded-xl p-6 border border-blue-200">
                            <h3 className="text-sm font-bold text-slate-900 mb-5 flex items-center gap-2">
                                <div className="p-2 rounded-lg bg-blue-600 text-white">
                                    <Target className="w-4 h-4" />
                                </div>
                                Perfect Authority for Case Resolution
                            </h3>
                            {report.perfectAuthority ? (
                                <div className="flex items-center gap-4">
                                    <div className="h-16 w-16 rounded-full bg-gradient-to-br from-blue-600 to-blue-700 flex items-center justify-center text-white font-bold text-2xl shadow-lg shadow-blue-500/30">
                                        {report.perfectAuthority.worker.charAt(0)}
                                    </div>
                                    <div className="flex-1">
                                        <p className="font-bold text-slate-900 text-lg">{report.perfectAuthority.worker}</p>
                                        <p className="text-sm text-slate-600 font-medium">{report.perfectAuthority.department}</p>
                                        <div className="mt-3 flex items-center gap-2 flex-wrap">
                                            <span className="text-xs font-bold px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-700">
                                                {report.perfectAuthority.successRate}% Success
                                            </span>
                                            {report.perfectAuthority.specialRating && (
                                                <span className="text-xs font-bold px-3 py-1.5 rounded-full bg-blue-100 text-blue-700 flex items-center gap-1">
                                                    <BrainCircuit className="w-3 h-3" />
                                                    {report.perfectAuthority.specialRating}
                                                </span>
                                            )}
                                            <span className="text-xs text-slate-500 font-medium">
                                                {report.perfectAuthority.solved} solved
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <p className="text-sm text-slate-500 italic">No top performing authority identified in this scope.</p>
                            )}
                        </div>

                        <div className="bg-gradient-to-br from-amber-50 to-white rounded-xl p-6 border border-amber-200">
                            <h3 className="text-sm font-bold text-slate-900 mb-5 flex items-center gap-2">
                                <div className="p-2 rounded-lg bg-amber-600 text-white">
                                    <Activity className="w-4 h-4" />
                                </div>
                                Most Rated Workers by Department
                            </h3>
                            <div className="space-y-3 max-h-44 overflow-y-auto pr-3">
                                {report.topRatedWorkers.length ? report.topRatedWorkers.map((worker) => (
                                    <div key={worker.department} className="flex items-center justify-between gap-3 text-sm p-3 rounded-lg hover:bg-slate-50 transition-colors">
                                        <div className="min-w-0">
                                            <p className="font-semibold text-slate-900">{worker.name}</p>
                                            <p className="text-xs text-slate-500">{worker.department}</p>
                                        </div>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                            <span className="font-bold text-slate-900">{worker.rating.toFixed(1)}</span>
                                            <div className="flex text-amber-400">
                                                {'★'.repeat(Math.round(worker.rating))}
                                            </div>
                                            <span className="text-xs text-slate-400">({worker.count})</span>
                                        </div>
                                    </div>
                                )) : <p className="text-sm text-slate-500 italic">No ratings data available.</p>}
                            </div>
                        </div>
                    </div>

                    {report.departments.length ? (
                        <div className="grid grid-cols-1 xl:grid-cols-[1.5fr_1fr] gap-8">
                            <div className="bg-gradient-to-br from-slate-50 to-white rounded-xl p-6 border border-slate-100">
                                <h3 className="text-sm font-bold text-slate-700 mb-4">Department Performance</h3>
                                <div className="h-96">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={report.departments}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                                            <XAxis dataKey="department" stroke="#64748b" />
                                            <YAxis allowDecimals={false} stroke="#64748b" />
                                            <Tooltip 
                                                contentStyle={{ backgroundColor: '#f1f5f9', border: 'none', borderRadius: '8px', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}
                                            />
                                            <Legend />
                                            <Bar dataKey="total" fill="#3b82f6" radius={[8, 8, 0, 0]} />
                                            <Bar dataKey="solved" fill="#10b981" radius={[8, 8, 0, 0]} />
                                            <Bar dataKey="pending" fill="#f59e0b" radius={[8, 8, 0, 0]} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                            <div className="space-y-3">
                                {(report.workerPerformance.length ? report.workerPerformance : report.departments).slice(0, 6).map((item) => (
                                    <div key={item.worker || item.department} className="border border-slate-200 rounded-xl p-4 hover:shadow-md hover:border-slate-300 transition-all duration-200 bg-gradient-to-br from-slate-50 to-white">
                                        <div className="flex items-center justify-between gap-3">
                                            <div className="flex items-center gap-2 flex-1">
                                                <p className="font-semibold text-slate-900 truncate">{item.worker || item.department}</p>
                                                {item.specialRating && (
                                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 border border-blue-200 shrink-0">
                                                        <BrainCircuit className="w-3 h-3" />
                                                        Hero
                                                    </span>
                                                )}
                                            </div>
                                            <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 shrink-0">{item.successRate}% solved</span>
                                        </div>
                                        <p className="mt-2.5 text-sm text-slate-600"><span className="font-semibold">{item.assigned || item.total}</span> total cases • <span className="font-semibold">{item.pending}</span> pending</p>
                                        {item.specialRating && <p className="mt-2 text-[11px] font-bold text-blue-600 italic">{item.specialRating}</p>}
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : <EmptyState text="No department analytics available for the selected scope." />}

                    <div className="mt-8">
                        <h3 className="mb-4 text-sm font-bold text-slate-900 flex items-center gap-2">
                            <Lightbulb className="w-5 h-5 text-amber-500" />
                            Safety Alerts & Recommendations
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {report.recommendations.map((recommendation, index) => (
                                <div key={index} className="border border-amber-200 rounded-xl p-5 bg-gradient-to-br from-amber-50 to-white hover:shadow-md transition-all duration-200">
                                    <div className="flex items-start gap-3">
                                        <Lightbulb className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                                        <p className="text-sm font-medium text-slate-700 leading-relaxed">{recommendation}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </Panel>
            </div>
        </div>
    );
};

export default AIReports;
