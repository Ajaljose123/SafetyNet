const Incident = require('../models/Incident');
const User = require('../models/User');

const CACHE_TTL_MS = 5 * 60 * 1000;
const analyticsCache = new Map();

const SOLVED_STATUSES = new Set(['Resolved']);
const PENDING_STATUSES = new Set(['Reported', 'Assigned', 'In Progress', 'Visit Place', 'Report Submitted']);
const HIGH_RISK_TYPES = new Set(['Theft', 'Accident', 'Assault', 'Fire', 'Medical']);

const calculateDistance = (lat1, lng1, lat2, lng2) => {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const toMonthKey = (date) => {
    const d = new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const clampNumber = (value, fallback) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
};

const getLocationKey = (incident) => {
    const place = incident.place || incident.locationName || 'Unknown area';
    const district = incident.district || 'Unknown district';
    return `${place}, ${district}`;
};

const getBaseQueryForUser = (user) => {
    if (user.role === 'admin' || user.role === 'citizen') return {};

    if (user.role === 'authority') {
        return {
            $or: [
                { targetDepartment: user.department },
                { assignedAuthority: user._id },
                { 'calledAuthorities.authority': user._id },
            ],
        };
    }

    const query = {};
    return query;
};

const applyFilters = (query, filters) => {
    const finalQuery = { ...query };

    if (filters.dateFrom || filters.dateTo) {
        finalQuery.createdAt = {};
        if (filters.dateFrom) finalQuery.createdAt.$gte = new Date(filters.dateFrom);
        if (filters.dateTo) {
            const end = new Date(filters.dateTo);
            end.setHours(23, 59, 59, 999);
            finalQuery.createdAt.$lte = end;
        }
    }

    if (filters.department) finalQuery.targetDepartment = filters.department;
    if (filters.incidentType) finalQuery.type = filters.incidentType;

    if (filters.status === 'solved') {
        finalQuery.status = { $in: Array.from(SOLVED_STATUSES) };
    } else if (filters.status === 'pending') {
        finalQuery.status = { $in: Array.from(PENDING_STATUSES) };
    } else if (filters.status) {
        finalQuery.status = filters.status;
    }

    return finalQuery;
};

const filterByRadius = (incidents, user, radiusKm) => {
    const lat = user.location?.lat;
    const lng = user.location?.lng;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return incidents;

    return incidents.filter((incident) => {
        const incidentLat = incident.location?.lat;
        const incidentLng = incident.location?.lng;
        if (!Number.isFinite(incidentLat) || !Number.isFinite(incidentLng)) return false;
        return calculateDistance(lat, lng, incidentLat, incidentLng) <= radiusKm;
    });
};

const getSortedValues = (map, labelKey, valueKey, limit = 8) => {
    return Array.from(map.entries())
        .map(([name, value]) => ({ [labelKey]: name, [valueKey]: value }))
        .sort((a, b) => b[valueKey] - a[valueKey])
        .slice(0, limit);
};

const buildMonthlyTrend = (incidents) => {
    const monthMap = new Map();
    const now = new Date();

    for (let i = 5; i >= 0; i -= 1) {
        const month = new Date(now.getFullYear(), now.getMonth() - i, 1);
        monthMap.set(toMonthKey(month), { month: toMonthKey(month), incidents: 0, solved: 0, pending: 0 });
    }

    incidents.forEach((incident) => {
        const key = toMonthKey(incident.createdAt);
        if (!monthMap.has(key)) monthMap.set(key, { month: key, incidents: 0, solved: 0, pending: 0 });
        const row = monthMap.get(key);
        row.incidents += 1;
        if (SOLVED_STATUSES.has(incident.status)) row.solved += 1;
        if (PENDING_STATUSES.has(incident.status)) row.pending += 1;
    });

    return Array.from(monthMap.values()).sort((a, b) => a.month.localeCompare(b.month)).slice(-6);
};

const buildPredictions = (trend, typeFrequency, hotspots) => {
    const recent = trend.slice(-3);
    const previous = trend.slice(-6, -3);
    const recentAvg = recent.reduce((sum, item) => sum + item.incidents, 0) / Math.max(recent.length, 1);
    const previousAvg = previous.reduce((sum, item) => sum + item.incidents, 0) / Math.max(previous.length, 1);
    const change = previousAvg === 0 ? recentAvg : ((recentAvg - previousAvg) / previousAvg) * 100;
    const projected = Math.max(0, Math.round(recentAvg + (recentAvg - previousAvg) * 0.5));

    let riskLevel = 'Stable';
    if (change >= 25 || projected >= 10) riskLevel = 'High';
    else if (change >= 10 || projected >= 5) riskLevel = 'Moderate';
    else if (change <= -15) riskLevel = 'Improving';

    return {
        nextMonthEstimate: projected,
        riskLevel,
        trendChangePercent: Number(change.toFixed(1)),
        likelyIncidentType: typeFrequency[0]?.type || 'Insufficient data',
        watchLocation: hotspots[0]?.location || 'No hotspot detected',
    };
};

const buildRecommendations = (role, predictions, hotspots, frequency) => {
    if (role === 'citizen') {
        return [
            hotspots[0] ? `Avoid repeated late-hour travel around ${hotspots[0].location} when possible.` : 'Keep your profile location updated to receive nearby risk reports.',
            frequency[0] ? `Stay alert for ${frequency[0].type.toLowerCase()} reports in your area.` : 'Report incidents with precise location details to improve local awareness.',
            predictions.riskLevel === 'High' ? 'Use Nearby Help before visiting high-risk areas.' : 'Review safety alerts weekly for changing local patterns.',
        ];
    }

    if (role === 'authority') {
        return [
            hotspots[0] ? `Increase patrol visibility around ${hotspots[0].location}.` : 'Add worker location data to improve hotspot coverage.',
            predictions.likelyIncidentType !== 'Insufficient data' ? `Prepare response capacity for ${predictions.likelyIncidentType.toLowerCase()} cases.` : 'Resolve assigned cases consistently to improve prediction quality.',
            'Review pending cases older than the current trend window to reduce backlog.',
        ];
    }

    return [
        hotspots[0] ? `Prioritize cross-department review for ${hotspots[0].location}.` : 'Improve incident location capture across departments.',
        predictions.riskLevel === 'High' ? 'Schedule a prevention review for departments with rising incident loads.' : 'Maintain department-level monitoring for trend shifts.',
        'Compare solved-case rates before reallocating city-wide resources.',
    ];
};

const summarizeAnalytics = async (incidents, user, filters) => {
    const typeMap = new Map();
    const locationRiskMap = new Map();
    const solvedLocationMap = new Map();
    const departmentMap = new Map();

    incidents.forEach((incident) => {
        typeMap.set(incident.type, (typeMap.get(incident.type) || 0) + 1);

        const location = getLocationKey(incident);
        const riskWeight = HIGH_RISK_TYPES.has(incident.type) || incident.isEmergency ? 2 : 1;
        const existingRisk = locationRiskMap.get(location) || {
            location,
            incidents: 0,
            thefts: 0,
            accidents: 0,
            emergencies: 0,
            riskScore: 0,
            lat: incident.location?.lat,
            lng: incident.location?.lng,
        };
        existingRisk.incidents += 1;
        existingRisk.riskScore += riskWeight;
        if (incident.type === 'Theft') existingRisk.thefts += 1;
        if (incident.type === 'Accident') existingRisk.accidents += 1;
        if (incident.isEmergency) existingRisk.emergencies += 1;
        if (!existingRisk.lat && incident.location?.lat) existingRisk.lat = incident.location.lat;
        if (!existingRisk.lng && incident.location?.lng) existingRisk.lng = incident.location.lng;
        locationRiskMap.set(location, existingRisk);

        if (SOLVED_STATUSES.has(incident.status)) {
            solvedLocationMap.set(location, (solvedLocationMap.get(location) || 0) + 1);
        }

        const department = incident.targetDepartment || 'Police';
        const departmentStats = departmentMap.get(department) || {
            department,
            total: 0,
            solved: 0,
            pending: 0,
            successRate: 0,
        };
        departmentStats.total += 1;
        if (SOLVED_STATUSES.has(incident.status)) departmentStats.solved += 1;
        if (PENDING_STATUSES.has(incident.status)) departmentStats.pending += 1;
        departmentMap.set(department, departmentStats);
    });

    const typeFrequency = getSortedValues(typeMap, 'type', 'count');
    const typeDistribution = typeFrequency.map((item) => ({
        name: item.type,
        value: item.count,
    }));

    const hotspots = Array.from(locationRiskMap.values())
        .map((item) => ({
            ...item,
            riskLevel: item.riskScore >= 8 ? 'High' : item.riskScore >= 4 ? 'Moderate' : 'Low',
        }))
        .sort((a, b) => b.riskScore - a.riskScore)
        .slice(0, 10);

    const solvedByLocation = getSortedValues(solvedLocationMap, 'location', 'solved', 8).map((item) => {
        const total = locationRiskMap.get(item.location)?.incidents || item.solved;
        return {
            ...item,
            successRate: Math.round((item.solved / total) * 100),
        };
    });

    const departmentAnalysis = Array.from(departmentMap.values())
        .map((item) => ({
            ...item,
            successRate: item.total ? Math.round((item.solved / item.total) * 100) : 0,
        }))
        .sort((a, b) => b.total - a.total);

    const trend = buildMonthlyTrend(incidents);
    const prediction = buildPredictions(trend, typeFrequency, hotspots);
    const solved = incidents.filter((incident) => SOLVED_STATUSES.has(incident.status)).length;
    const pending = incidents.filter((incident) => PENDING_STATUSES.has(incident.status)).length;
    const emergency = incidents.filter((incident) => incident.isEmergency).length;

    let workerPerformance = [];
    if (user.role === 'authority' || user.role === 'admin') {
        const assignedCounts = new Map();
        incidents.forEach((incident) => {
            if (!incident.assignedAuthority) return;
            const authority = incident.assignedAuthority;
            const key = authority._id.toString();
            const stats = assignedCounts.get(key) || {
                worker: authority.name || 'Unknown worker',
                department: authority.department || incident.targetDepartment || 'Police',
                assigned: 0,
                solved: 0,
                pending: 0,
                successRate: 0,
            };
            stats.assigned += 1;
            stats.lifetimeEmergencyCount = authority.emergencyResolutionsCount || 0;
            if (SOLVED_STATUSES.has(incident.status)) {
                stats.solved += 1;
                if (incident.isEmergency) {
                    stats.emergencySolvedCount = (stats.emergencySolvedCount || 0) + 1;
                }
            }
            if (PENDING_STATUSES.has(incident.status)) stats.pending += 1;
            assignedCounts.set(key, stats);
        });
        workerPerformance = Array.from(assignedCounts.values())
            .map((item) => ({
                ...item,
                successRate: item.assigned ? Math.round((item.solved / item.assigned) * 100) : 0,
                specialRating: (item.emergencySolvedCount > 0 || item.lifetimeEmergencyCount > 0) 
                    ? `Emergency Hero (x${Math.max(item.emergencySolvedCount || 0, item.lifetimeEmergencyCount || 0)})` 
                    : null
            }))
            .sort((a, b) => b.solved - a.solved)
            .slice(0, 8);
    }

    const mostReportedByLocation = Array.from(locationRiskMap.values())
        .map((item) => ({
            location: item.location,
            count: item.incidents,
            successRate: solvedLocationMap.get(item.location) 
                ? Math.round((solvedLocationMap.get(item.location) / item.incidents) * 100)
                : 0
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8);

    const perfectAuthority = workerPerformance.length > 0 
        ? [...workerPerformance].sort((a, b) => {
            if (b.successRate !== a.successRate) return b.successRate - a.successRate;
            return b.solved - a.solved;
        })[0]
        : null;

    return {
        scope: {
            role: user.role,
            department: user.department || 'All departments',
            district: user.district || '',
            place: user.place || '',
            radiusKm: filters.radiusKm,
        },
        kpis: {
            total: incidents.length,
            solved,
            pending,
            emergency,
            successRate: incidents.length ? Math.round((solved / incidents.length) * 100) : 0,
        },
        frequency: typeFrequency,
        typeDistribution,
        hotspots,
        mostReportedByLocation,
        trend,
        prediction,
        departments: departmentAnalysis,
        workerPerformance,
        perfectAuthority,
        recommendations: buildRecommendations(user.role, prediction, hotspots, typeFrequency),
        generatedAt: new Date().toISOString(),
    };
};

const getAIReport = async (req, res) => {
    try {
        const filters = {
            dateFrom: req.query.dateFrom,
            dateTo: req.query.dateTo,
            department: req.user.role === 'authority' ? '' : req.query.department,
            incidentType: req.query.incidentType,
            status: req.query.status,
            radiusKm: clampNumber(req.query.radiusKm, 25),
        };

        const cacheKey = JSON.stringify({
            user: req.user._id,
            role: req.user.role,
            query: req.query,
            updatedBucket: Math.floor(Date.now() / CACHE_TTL_MS),
        });

        const cached = analyticsCache.get(cacheKey);
        if (cached && Date.now() - cached.createdAt < CACHE_TTL_MS) {
            return res.status(200).json({ ...cached.data, cache: 'hit' });
        }

        const query = applyFilters(getBaseQueryForUser(req.user), filters);
        
        // Clean up any legacy incidents with 'Other' type or 'General' department
        await Incident.deleteMany({ 
            $or: [
                { type: 'Other' },
                { targetDepartment: 'General' }
            ]
        });

        let incidents = await Incident.find(query)
            .populate('assignedAuthority', 'name email department averageRating ratingCount')
            .lean();

        const topRatedWorkers = await User.find({ 
            role: 'authority', 
            ratingCount: { $gt: 0 },
            department: { $ne: '' }
        })
        .sort({ averageRating: -1, ratingCount: -1 })
        .limit(20)
        .lean();

        // Group by department to find the top one for each
        const workersByDept = {};
        topRatedWorkers.forEach(w => {
            if (!workersByDept[w.department]) {
                workersByDept[w.department] = {
                    name: w.name,
                    rating: w.averageRating,
                    count: w.ratingCount,
                    department: w.department
                };
            }
        });

        const data = await summarizeAnalytics(incidents, req.user, filters);
        data.topRatedWorkers = Object.values(workersByDept);

        analyticsCache.set(cacheKey, { createdAt: Date.now(), data });

        return res.status(200).json({ ...data, cache: 'miss' });
    } catch (error) {
        return res.status(400).json({ message: error.message });
    }
};

module.exports = {
    getAIReport,
};
