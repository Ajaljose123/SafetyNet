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

const StatCard = ({ label, value, helper, icon, tone = 'blue' }) => {
    const tones = {
        blue: 'bg-blue-50 text-blue-700 border-blue-100',
        green: 'bg-emerald-50 text-emerald-700 border-emerald-100',
        amber: 'bg-amber-50 text-amber-700 border-amber-100',
        red: 'bg-red-50 text-red-700 border-red-100',
    };

    return (
        <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="flex items-start justify-between gap-3">
                <div>
                    <p className="text-sm text-slate-500">{label}</p>
                    <p className="mt-2 text-2xl font-semibold text-slate-900">{value}</p>
                    {helper && <p className="mt-1 text-xs text-slate-500">{helper}</p>}
                </div>
                <span className={`p-2 rounded-lg border ${tones[tone]}`}>
                    {icon}
                </span>
            </div>
        </div>
    );
};

const Panel = ({ id, title, children, action }) => (
    <section id={id} className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-4">
            <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
            {action}
        </div>
        {children}
    </section>
);

const EmptyState = ({ text }) => (
    <div className="h-72 flex items-center justify-center border border-dashed border-slate-200 rounded-lg text-sm text-slate-500">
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
        <div className="flex gap-5">
            <aside className={`hidden lg:flex shrink-0 flex-col bg-white border border-slate-200 rounded-lg h-[calc(100vh-8rem)] sticky top-0 transition-all ${menuCollapsed ? 'w-20' : 'w-72'}`}>
                <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200">
                    <div className="flex items-center gap-3 min-w-0">
                        <span className="p-2 rounded-lg bg-blue-50 text-blue-700">
                            <BrainCircuit className="w-5 h-5" />
                        </span>
                        {!menuCollapsed && (
                            <div className="min-w-0">
                                <p className="font-semibold text-slate-900 truncate">AI Reports</p>
                                <p className="text-xs text-slate-500 capitalize">{user?.role} view</p>
                            </div>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={() => setMenuCollapsed((value) => !value)}
                        className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100"
                        aria-label="Toggle AI report menu"
                    >
                        {menuCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                    </button>
                </div>

                <nav className="p-3 space-y-1">
                    {reportMenu.map((item) => {
                        const Icon = item.icon;
                        const isActive = activeSection === item.id;
                        return (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => selectSection(item.id)}
                                title={menuCollapsed ? item.label : ''}
                                className={`w-full flex items-center gap-3 rounded-lg px-3 py-3 text-left text-sm transition-colors ${isActive ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}
                            >
                                <Icon className="w-5 h-5 shrink-0" />
                                {!menuCollapsed && <span className="leading-snug">{item.label}</span>}
                            </button>
                        );
                    })}
                </nav>
            </aside>

            <div className="flex-1 space-y-5 min-w-0">
                <div className="bg-white border border-slate-200 rounded-lg p-5">
                    <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                        <div>
                            <div className="flex items-center gap-2 text-sm font-semibold text-blue-700">
                                <BrainCircuit className="w-4 h-4" />
                                AI-powered incident intelligence
                            </div>
                            <h1 className="mt-2 text-2xl font-semibold text-slate-900">{reportTitle}</h1>
                            <p className="mt-1 text-sm text-slate-500">{reportSubtitle}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <button
                                type="button"
                                onClick={() => setShowFilters(true)}
                                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                            >
                                <Filter className="w-4 h-4" />
                                Filter
                            </button>
                            <button
                                type="button"
                                onClick={fetchReport}
                                className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
                                disabled={loading}
                            >
                                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                                Generate Report
                            </button>
                        </div>
                    </div>

                    {/* Filter Modal */}
                    {showFilters && (
                        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
                            <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
                                <div className="flex items-center justify-between border-b border-slate-100 p-4 bg-slate-50/50">
                                    <div className="flex items-center gap-2">
                                        <div className="p-2 rounded-lg bg-blue-50 text-blue-700">
                                            <Filter className="w-4 h-4" />
                                        </div>
                                        <div>
                                            <h2 className="font-semibold text-slate-900">Filter Reports</h2>
                                            <p className="text-xs text-slate-500">Refine the AI incident intelligence data</p>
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
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <label className="space-y-1.5">
                                            <span className="text-sm font-medium text-slate-700">Date from</span>
                                            <input
                                                name="dateFrom"
                                                type="date"
                                                value={filters.dateFrom}
                                                onChange={handleFilterChange}
                                                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                            />
                                        </label>
                                        <label className="space-y-1.5">
                                            <span className="text-sm font-medium text-slate-700">Date to</span>
                                            <input
                                                name="dateTo"
                                                type="date"
                                                value={filters.dateTo}
                                                onChange={handleFilterChange}
                                                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                            />
                                        </label>
                                        {user?.role !== 'authority' && (
                                            <label className="space-y-1.5">
                                                <span className="text-sm font-medium text-slate-700">Department</span>
                                                <select
                                                    name="department"
                                                    value={filters.department}
                                                    onChange={handleFilterChange}
                                                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all bg-white"
                                                >
                                                    <option value="">All departments</option>
                                                    {DEPARTMENTS.map((department) => (
                                                        <option key={department} value={department}>{department}</option>
                                                    ))}
                                                </select>
                                            </label>
                                        )}
                                        <label className="space-y-1.5">
                                            <span className="text-sm font-medium text-slate-700">Incident type</span>
                                            <select
                                                name="incidentType"
                                                value={filters.incidentType}
                                                onChange={handleFilterChange}
                                                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all bg-white"
                                            >
                                                <option value="">All types</option>
                                                {INCIDENT_TYPES.map((type) => (
                                                    <option key={type} value={type}>{type}</option>
                                                ))}
                                            </select>
                                        </label>
                                        <label className="space-y-1.5">
                                            <span className="text-sm font-medium text-slate-700">Status</span>
                                            <select
                                                name="status"
                                                value={filters.status}
                                                onChange={handleFilterChange}
                                                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all bg-white"
                                            >
                                                {STATUS_OPTIONS.map((status) => (
                                                    <option key={status.value} value={status.value}>{status.label}</option>
                                                ))}
                                            </select>
                                        </label>
                                        <label className="space-y-1.5">
                                            <span className="text-sm font-medium text-slate-700">Radius km</span>
                                            <input
                                                name="radiusKm"
                                                type="number"
                                                min="1"
                                                max="100"
                                                value={filters.radiusKm}
                                                onChange={handleFilterChange}
                                                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                            />
                                        </label>
                                    </div>
                                </div>

                                <div className="border-t border-slate-100 p-4 bg-slate-50/50 flex items-center justify-end gap-3">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            clearFilters();
                                            fetchReport();
                                            setShowFilters(false);
                                        }}
                                        className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-800 transition-colors"
                                    >
                                        Reset Filters
                                    </button>
                                    <div className="flex gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setShowFilters(false)}
                                            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                fetchReport();
                                                setShowFilters(false);
                                            }}
                                            className="px-6 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 shadow-md shadow-blue-500/20 transition-all"
                                        >
                                            Apply Filters
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
                    <StatCard label="Total incidents" value={report.kpis.total} helper="In current report scope" icon={<Activity className="w-5 h-5" />} />
                    <StatCard label="Solved cases" value={report.kpis.solved} helper={`${report.kpis.successRate}% success rate`} icon={<CheckCircle2 className="w-5 h-5" />} tone="green" />
                    <StatCard label="Pending cases" value={report.kpis.pending} helper="Needs action or monitoring" icon={<Clock className="w-5 h-5" />} tone="amber" />
                    <StatCard label="Emergency cases" value={report.kpis.emergency} helper="High urgency signals" icon={<ShieldAlert className="w-5 h-5" />} tone="red" />
                    <StatCard label="Predicted next month" value={report.prediction.nextMonthEstimate ?? 0} helper={report.prediction.riskLevel || 'Stable'} icon={<Target className="w-5 h-5" />} />
                </div>

                <Panel id="frequency" title="Frequently Occurring Incidents">
                    {report.frequency.length ? (
                        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                            <div className="h-80">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={report.frequency}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                        <XAxis dataKey="type" />
                                        <YAxis allowDecimals={false} />
                                        <Tooltip />
                                        <Bar dataKey="count" fill="#2563eb" radius={[6, 6, 0, 0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                            <div className="h-80">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie data={report.typeDistribution} dataKey="value" nameKey="name" innerRadius={60} outerRadius={105} paddingAngle={2}>
                                            {report.typeDistribution.map((entry, index) => (
                                                <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
                                            ))}
                                        </Pie>
                                        <Tooltip />
                                        <Legend />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    ) : <EmptyState text="No incident frequency data for the selected filters." />}
                </Panel>

                <Panel id="locations" title="Dangerous Locations Detection">
                    {report.hotspots.length ? (
                        <div className="grid grid-cols-1 xl:grid-cols-[1.4fr_1fr] gap-5">
                            <div className="h-96 overflow-hidden rounded-lg border border-slate-200">
                                <MapContainer center={mapCenter} zoom={8} className="h-full w-full" scrollWheelZoom={false}>
                                    <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                                    {report.hotspots.filter((spot) => Number.isFinite(spot.lat) && Number.isFinite(spot.lng)).map((spot) => (
                                        <CircleMarker
                                            key={spot.location}
                                            center={[spot.lat, spot.lng]}
                                            radius={Math.max(12, Math.min(34, spot.riskScore * 4))}
                                            pathOptions={{ color: '#dc2626', fillColor: '#ef4444', fillOpacity: 0.35, weight: 1 }}
                                        >
                                            <Popup>
                                                <strong>{spot.location}</strong><br />
                                                Risk: {spot.riskLevel}<br />
                                                Incidents: {spot.incidents}
                                            </Popup>
                                        </CircleMarker>
                                    ))}
                                </MapContainer>
                            </div>
                            <div className="space-y-3">
                                {report.hotspots.slice(0, 6).map((spot) => (
                                    <div key={spot.location} className="border border-slate-200 rounded-lg p-3">
                                        <div className="flex items-center justify-between gap-3">
                                            <p className="font-medium text-slate-900">{spot.location}</p>
                                            <span className={`text-xs font-semibold px-2 py-1 rounded-full ${spot.riskLevel === 'High' ? 'bg-red-50 text-red-700' : spot.riskLevel === 'Moderate' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>
                                                {spot.riskLevel}
                                            </span>
                                        </div>
                                        <p className="mt-2 text-sm text-slate-500">{spot.incidents} incidents, risk score {spot.riskScore}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : <EmptyState text="No dangerous location data available for this report." />}
                </Panel>

                <Panel id="reported" title="Most Reported Cases by Location">
                    {report.mostReportedByLocation.length ? (
                        <div className="h-80">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={report.mostReportedByLocation}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                    <XAxis dataKey="location" interval={0} angle={-12} textAnchor="end" height={70} />
                                    <YAxis allowDecimals={false} />
                                    <Tooltip />
                                    <Bar dataKey="count" name="Total Reports" fill="#2563eb" radius={[6, 6, 0, 0]} />
                                    <Bar dataKey="successRate" name="Solve Rate %" fill="#16a34a" radius={[6, 6, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    ) : <EmptyState text="No report data for the selected scope." />}
                </Panel>

                <Panel id="prediction" title="Incident Trend Prediction">
                    <div className="grid grid-cols-1 xl:grid-cols-[1.4fr_1fr] gap-5">
                        {report.trend.length ? (
                            <div className="h-80">
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart data={report.trend}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                        <XAxis dataKey="month" />
                                        <YAxis allowDecimals={false} />
                                        <Tooltip />
                                        <Legend />
                                        <Line type="monotone" dataKey="incidents" stroke="#2563eb" strokeWidth={3} dot={{ r: 4 }} />
                                        <Line type="monotone" dataKey="solved" stroke="#16a34a" strokeWidth={2} dot={{ r: 3 }} />
                                        <Line type="monotone" dataKey="pending" stroke="#f97316" strokeWidth={2} dot={{ r: 3 }} />
                                    </LineChart>
                                </ResponsiveContainer>
                            </div>
                        ) : <EmptyState text="No trend data available." />}
                        <div className="space-y-3">
                            <div className="border border-slate-200 rounded-lg p-4">
                                <p className="text-sm text-slate-500">Risk level</p>
                                <p className="mt-1 text-2xl font-semibold text-slate-900">{report.prediction.riskLevel || 'Stable'}</p>
                            </div>
                            <div className="border border-slate-200 rounded-lg p-4">
                                <p className="text-sm text-slate-500">Likely incident type</p>
                                <p className="mt-1 text-lg font-semibold text-slate-900">{report.prediction.likelyIncidentType || 'Insufficient data'}</p>
                            </div>
                            <div className="border border-slate-200 rounded-lg p-4">
                                <p className="text-sm text-slate-500">Watch location</p>
                                <p className="mt-1 text-lg font-semibold text-slate-900">{report.prediction.watchLocation || 'No hotspot detected'}</p>
                            </div>
                        </div>
                    </div>
                </Panel>

                <Panel id="departments" title="Department-wise Analysis">
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 mb-5">
                        <div className="bg-slate-50 rounded-xl p-5 border border-slate-200">
                            <h3 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2">
                                <Target className="w-4 h-4 text-blue-600" />
                                Perfect Authority for Case Resolution
                            </h3>
                            {report.perfectAuthority ? (
                                <div className="flex items-center gap-4">
                                    <div className="h-14 w-14 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-bold text-xl">
                                        {report.perfectAuthority.worker.charAt(0)}
                                    </div>
                                    <div>
                                        <p className="font-semibold text-slate-900 text-lg">{report.perfectAuthority.worker}</p>
                                        <p className="text-sm text-slate-500">{report.perfectAuthority.department}</p>
                                        <div className="mt-2 flex items-center gap-3">
                                            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-green-100 text-green-700">
                                                {report.perfectAuthority.successRate}% Success Rate
                                            </span>
                                            {report.perfectAuthority.specialRating && (
                                                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 flex items-center gap-1">
                                                    <BrainCircuit className="w-3 h-3" />
                                                    {report.perfectAuthority.specialRating}
                                                </span>
                                            )}
                                            <span className="text-xs text-slate-500">
                                                {report.perfectAuthority.solved} cases solved
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <p className="text-sm text-slate-500 italic">No top performing authority identified in this scope.</p>
                            )}
                        </div>

                        <div className="bg-slate-50 rounded-xl p-5 border border-slate-200">
                            <h3 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2">
                                <Activity className="w-4 h-4 text-amber-600" />
                                Most Rated Workers by Department
                            </h3>
                            <div className="space-y-3 max-h-40 overflow-y-auto pr-2 custom-scrollbar">
                                {report.topRatedWorkers.length ? report.topRatedWorkers.map((worker) => (
                                    <div key={worker.department} className="flex items-center justify-between gap-3 text-sm">
                                        <div className="min-w-0">
                                            <p className="font-medium text-slate-900 truncate">{worker.name}</p>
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
                        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                            <div className="h-80">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={report.departments}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                        <XAxis dataKey="department" />
                                        <YAxis allowDecimals={false} />
                                        <Tooltip />
                                        <Legend />
                                        <Bar dataKey="total" fill="#2563eb" radius={[6, 6, 0, 0]} />
                                        <Bar dataKey="solved" fill="#16a34a" radius={[6, 6, 0, 0]} />
                                        <Bar dataKey="pending" fill="#f97316" radius={[6, 6, 0, 0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                            <div className="space-y-3">
                                {(report.workerPerformance.length ? report.workerPerformance : report.departments).slice(0, 6).map((item) => (
                                    <div key={item.worker || item.department} className="border border-slate-200 rounded-lg p-3">
                                        <div className="flex items-center justify-between gap-3">
                                            <div className="flex items-center gap-2">
                                                <p className="font-medium text-slate-900">{item.worker || item.department}</p>
                                                {item.specialRating && (
                                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-600 border border-blue-100">
                                                        <BrainCircuit className="w-2.5 h-2.5" />
                                                        Hero
                                                    </span>
                                                )}
                                            </div>
                                            <span className="text-xs font-semibold px-2 py-1 rounded-full bg-emerald-50 text-emerald-700">{item.successRate}% solved</span>
                                        </div>
                                        <p className="mt-2 text-sm text-slate-500">{item.assigned || item.total} total cases, {item.pending} pending</p>
                                        {item.specialRating && <p className="mt-1 text-[11px] font-medium text-blue-600 italic">{item.specialRating}</p>}
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : <EmptyState text="No department analytics available for the selected scope." />}

                    <div className="mt-5">
                        <h3 className="mb-3 text-sm font-semibold text-slate-700">Safety alerts and recommendations</h3>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            {report.recommendations.map((recommendation) => (
                                <div key={recommendation} className="border border-slate-200 rounded-lg p-4 bg-slate-50">
                                    <div className="flex items-start gap-3">
                                        <Lightbulb className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                                        <p className="text-sm text-slate-700">{recommendation}</p>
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
