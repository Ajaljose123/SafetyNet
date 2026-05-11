const Incident = require('../models/Incident');
const User = require('../models/User');
const Notification = require('../models/Notification');
const https = require('https');

// Helper: create a notification for a user
const createNotification = async (recipientId, title, message, type = 'Incident Update', relatedId = null) => {
    try {
        await Notification.create({ recipient: recipientId, title, message, type, relatedId });
    } catch (err) {
        console.error('Failed to create notification:', err.message);
    }
};

// Helper: get all admin user IDs
const getAdminIds = async () => {
    const admins = await User.find({ role: 'admin' }).select('_id');
    return admins.map(a => a._id);
};

// Haversine formula to calculate distance between two coordinates in kilometers
const calculateDistance = (lat1, lng1, lat2, lng2) => {
    const R = 6371; // Earth's radius in kilometers
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
};

// Map incident types to departments
const INCIDENT_TYPE_TO_DEPARTMENT = {
    'Theft': 'Police',
    'Assault': 'Police',
    'Accident': 'Police',
    'Fire': 'Fire Station',
    'Medical': 'Medical',
    'Food': 'Food'
};

// Helper function to fetch location details from coordinates using OpenStreetMap Nominatim API
const getLocationDetailsFromCoordinates = (lat, lng) => {
    return new Promise((resolve) => {
        const options = {
            hostname: 'nominatim.openstreetmap.org',
            path: `/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
            method: 'GET',
            headers: {
                'User-Agent': 'SafetyNet-App/1.0'
            }
        };

        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => {
                try {
                    const result = JSON.parse(data);
                    if (result && result.address) {
                        const address = result.address;
                        resolve({
                            locationName: result.display_name || '',
                            district: address.county || address.district || address.city || address.town || address.village || '',
                            place: address.suburb || address.neighbourhood || address.locality || address.hamlet || ''
                        });
                    } else {
                        resolve({ locationName: '', district: '', place: '' });
                    }
                } catch (error) {
                    console.error('Error parsing geocoding response:', error);
                    resolve({ locationName: '', district: '', place: '' });
                }
            });
        });

        req.on('error', (error) => {
            console.error('Error fetching location details:', error);
            resolve({ locationName: '', district: '', place: '' });
        });

        req.setTimeout(5000, () => {
            req.destroy();
            resolve({ locationName: '', district: '', place: '' });
        });

        req.end();
    });
};

// @desc    Get all incidents
// @route   GET /api/incidents
// @access  Private
const getIncidents = async (req, res) => {
    try {
        // Clean up any legacy incidents with 'Other' type or 'General' department
        await Incident.deleteMany({ 
            $or: [
                { type: 'Other' },
                { targetDepartment: 'General' }
            ]
        });

        let query = {};
        if (req.user.role === 'citizen') {
            // Citizens only see their incidents
            query.reporter = req.user._id;
        } else if (req.user.role === 'authority') {
            if (!req.user.assignedDepartment) {
                // Main authorities (stations) can see all incidents in their department
                // and any where they were explicitly called for assistance
                query.$or = [
                    { targetDepartment: req.user.department },
                    { assignedAuthority: req.user._id },
                    { 'calledAuthorities.authority': req.user._id }
                ];
            } else {
                // Sub-authorities (workers) ONLY see incidents assigned to them 
                // OR where they were called for assistance
                query.$or = [
                    { assignedAuthority: req.user._id },
                    { 'calledAuthorities.authority': req.user._id }
                ];
            }
        }

        // Allow filtering by status
        if (req.query.status) {
            query.status = req.query.status;
        }

        const incidents = await Incident.find(query)
            .populate('reporter', 'name email phoneNumber isVerified')
            .populate('assignedAuthority', 'name email department authorityType assignedDepartment')
            .populate('calledAuthorities.authority', 'name email department phoneNumber');
        res.status(200).json(incidents);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

// @desc    Set incident
// @route   POST /api/incidents
// @access  Private/Citizen
const createIncident = async (req, res) => {
    try {
        const { type, description, lat, lng } = req.body;

        if (!type || !description || !lat || !lng) {
            res.status(400);
            throw new Error('Please add all required fields');
        }

        const evidence = req.file ? req.file.path : null;

        // Determine target department based on incident type
        const targetDepartment = INCIDENT_TYPE_TO_DEPARTMENT[type] || 'Police';

        // Fetch location details from coordinates
        const locationDetails = await getLocationDetailsFromCoordinates(Number(lat), Number(lng));

        const incident = await Incident.create({
            reporter: req.user.id,
            type,
            targetDepartment,
            description,
            location: { lat: Number(lat), lng: Number(lng) },
            locationName: locationDetails.locationName,
            district: locationDetails.district,
            place: locationDetails.place,
            evidence
        });

        res.status(201).json(incident);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

// @desc    Update incident status
// @route   PUT /api/incidents/:id/status
// @access  Private/Authority/Admin
const updateIncidentStatus = async (req, res) => {
    try {
        const incident = await Incident.findById(req.params.id);

        if (!incident) {
            res.status(404);
            throw new Error('Incident not found');
        }

        // Only assigned authority or admin can update status
        if (req.user.role === 'authority' && (!incident.assignedAuthority || incident.assignedAuthority.toString() !== req.user._id.toString())) {
            res.status(403);
            throw new Error('Not authorized to manage this incident');
        }

        incident.status = req.body.status;
        const updatedIncident = await incident.save();

        // Send notifications for status changes
        const statusMessages = {
            'In Progress': {
                citizenMsg: `Your ${incident.type} incident is now being actively investigated. An authority is on the case.`,
                adminMsg: `The ${incident.type} incident in ${incident.place || 'the reported area'} has been accepted and is now In Progress.`
            },
            'Resolved': {
                citizenMsg: `Your ${incident.type} incident has been resolved. Thank you for reporting.`,
                adminMsg: `The ${incident.type} incident in ${incident.place || 'the reported area'} has been resolved.`
            }
        };
        if (statusMessages[req.body.status]) {
            const msgs = statusMessages[req.body.status];
            // Notify citizen
            await createNotification(
                incident.reporter,
                `Incident Status Updated: ${req.body.status}`,
                msgs.citizenMsg,
                'Incident Update',
                incident._id
            );
            // Notify admins
            const adminIds = await getAdminIds();
            for (const adminId of adminIds) {
                await createNotification(adminId, `Incident Status: ${req.body.status}`, msgs.adminMsg, 'Incident Update', incident._id);
            }
        }

        res.status(200).json(updatedIncident);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

module.exports = {
    getIncidents,
    createIncident,
    updateIncidentStatus,
};

// @desc    Assign incident to authority
// @route   PUT /api/incidents/:id/assign
// @access  Private/Admin
const assignIncidentToAuthority = async (req, res) => {
    try {
        const incident = await Incident.findById(req.params.id);

        if (!incident) {
            res.status(404);
            throw new Error('Incident not found');
        }

        // Only allow assignment if status is 'Reported'
        if (incident.status !== 'Reported') {
            res.status(400);
            throw new Error(`Cannot assign incident that is already ${incident.status.toLowerCase()}`);
        }

        const { authorityId } = req.body;
        const assignedAuthority = await User.findById(authorityId);

        if (!assignedAuthority || assignedAuthority.role !== 'authority') {
            res.status(400);
            throw new Error('Invalid authority user');
        }

        if (assignedAuthority.assignedDepartment && assignedAuthority.availabilityStatus === 'Busy') {
            res.status(400);
            throw new Error('Worker is already busy with another incident');
        }

        incident.assignedAuthority = authorityId;
        // Keep status as 'Reported' when admin assigns an authority
        // This allows for re-assignment and satisfies the "change its status to reported" request
        if (incident.status === 'Reported') {
            incident.status = 'Reported';
        }
        const updatedIncident = await incident.save();

        // Mark worker as busy
        assignedAuthority.availabilityStatus = 'Busy';
        await assignedAuthority.save();

        // Notify the assigned authority
        await createNotification(
            authorityId,
            'Incident Assigned to You',
            `You have been assigned to handle a ${incident.type} incident in ${incident.place || 'the reported area'}. Please review and accept or reject it.`,
            'Incident Update',
            incident._id
        );

        // Notify the reporter (citizen)
        await createNotification(
            incident.reporter,
            'Authority Assigned to Your Incident',
            `An authority has been assigned to your ${incident.type} incident. Your incident is now being processed.`,
            'Incident Update',
            incident._id
        );

        // Notify all admins
        const adminIds = await getAdminIds();
        for (const adminId of adminIds) {
            await createNotification(
                adminId,
                'Incident Authority Assigned',
                `Authority ${assignedAuthority.name} has been assigned to the ${incident.type} incident in ${incident.place || 'the reported area'}.`,
                'Incident Update',
                incident._id
            );
        }

        res.status(200).json(updatedIncident);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

// @desc    Get nearby authorities for an incident
// @route   GET /api/incidents/:id/nearby-authorities
// @access  Private/Admin
const getNearbyAuthorities = async (req, res) => {
    try {
        const incident = await Incident.findById(req.params.id);

        if (!incident) {
            res.status(404);
            throw new Error('Incident not found');
        }

        let authQuery = {
            role: 'authority',
            department: incident.targetDepartment,
            isVerified: true
        };

        if (req.user.role === 'authority') {
            authQuery.assignedDepartment = req.user.assignedDepartment || req.user._id;
        }

        const authorities = await User.find(authQuery).select('-password');

        if (authorities.length === 0) {
            return res.status(200).json([]);
        }

        const authoritiesWithDetails = await Promise.all(
            authorities.map(async (authority) => {
                let distance = null;
                if (authority.location && authority.location.lat && authority.location.lng &&
                    incident.location && incident.location.lat && incident.location.lng) {
                    distance = calculateDistance(
                        incident.location.lat,
                        incident.location.lng,
                        authority.location.lat,
                        authority.location.lng
                    );
                }

                return {
                    ...authority.toObject(),
                    distance: distance !== null ? Math.round(distance * 100) / 100 : null,
                    // Main Station Authorities (no assignedDepartment) act as dispatchers and are always "Available"
                    isAvailable: !authority.assignedDepartment || authority.availabilityStatus === 'Available'
                };
            })
        );

        // Sort authorities: available first (by distance), then busy (by distance)
        const sortedAuthorities = authoritiesWithDetails.sort((a, b) => {
            // First sort by availability (available first)
            if (a.isAvailable && !b.isAvailable) return -1;
            if (!a.isAvailable && b.isAvailable) return 1;

            // Then sort by distance (closest first)
            if (a.distance !== null && b.distance !== null) {
                return a.distance - b.distance;
            }
            if (a.distance === null && b.distance !== null) return 1;
            if (a.distance !== null && b.distance === null) return -1;
            return 0;
        });

        res.status(200).json(sortedAuthorities);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

// @desc    Update visit location for an incident
// @route   PUT /api/incidents/:id/visit-location
// @access  Private/Authority
const updateVisitLocation = async (req, res) => {
    try {
        const incident = await Incident.findById(req.params.id);

        if (!incident) {
            res.status(404);
            throw new Error('Incident not found');
        }

        // Only assigned authority can update visit location
        if (req.user.role === 'authority' && (!incident.assignedAuthority || incident.assignedAuthority.toString() !== req.user._id.toString())) {
            res.status(403);
            throw new Error('Not authorized to manage this incident');
        }

        const { lat, lng, authorityLat, authorityLng } = req.body;

        if (!lat || !lng) {
            res.status(400);
            throw new Error('Please provide valid coordinates');
        }

        // Verify authority's GPS location is provided
        if (!authorityLat || !authorityLng) {
            res.status(400);
            throw new Error('Please provide your current GPS location');
        }

        // Calculate distance between authority location and incident location
        const distance = calculateDistance(
            Number(authorityLat),
            Number(authorityLng),
            incident.location.lat,
            incident.location.lng
        );

        // Allow if within 0.5 km (500 meters)
        const MAX_ALLOWED_DISTANCE = 0.5;

        if (distance > MAX_ALLOWED_DISTANCE) {
            res.status(400);
            throw new Error(`You are ${distance.toFixed(2)} km away from the incident location. You must be within 0.5 km to proceed.`);
        }

        // Store visit location (the marked location on map)
        incident.visitLocation = {
            lat: Number(lat),
            lng: Number(lng),
            visitedAt: new Date()
        };

        // Store authority's verified GPS location
        incident.authorityVisitLocation = {
            lat: Number(authorityLat),
            lng: Number(authorityLng),
            verifiedAt: new Date()
        };

        incident.status = 'Visit Place';

        const updatedIncident = await incident.save();
        res.status(200).json({
            ...updatedIncident.toObject(),
            distance: distance.toFixed(2),
            locationVerified: true
        });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

// @desc    Submit authority report for an incident (Stage 2)
// @route   PUT /api/incidents/:id/submit-report
// @access  Private/Authority
const submitIncidentReport = async (req, res) => {
    try {
        console.log('Submit report request received:', {
            incidentId: req.params.id,
            userId: req.user._id,
            userRole: req.user.role,
            body: req.body
        });

        const incident = await Incident.findById(req.params.id);

        if (!incident) {
            console.log('Incident not found:', req.params.id);
            res.status(404);
            throw new Error('Incident not found');
        }

        console.log('Found incident:', {
            incidentId: incident._id,
            status: incident.status,
            assignedAuthority: incident.assignedAuthority
        });

        // Only assigned authority or admin can submit report
        if (req.user.role === 'authority') {
            if (!incident.assignedAuthority) {
                res.status(403);
                throw new Error('No authority assigned to this incident');
            }
            if (incident.assignedAuthority.toString() !== req.user._id.toString()) {
                res.status(403);
                throw new Error('Not authorized to manage this incident');
            }
        }

        // Allow report submission from 'Visit Place' or 'In Progress' status
        if (incident.status !== 'Visit Place' && incident.status !== 'In Progress') {
            console.log('Invalid status for report submission:', incident.status);
            res.status(400);
            throw new Error(`Cannot submit report when incident is in '${incident.status}' status`);
        }

        const { summary, actionsTaken, outcome } = req.body;

        if (!summary || !actionsTaken || !outcome) {
            res.status(400);
            throw new Error('Please provide all required fields: summary, actionsTaken, outcome');
        }

        // Check if document was uploaded
        const reportDocument = req.file ? req.file.path : null;
        console.log('Report document uploaded:', reportDocument);

        // Store the final resolution report
        incident.finalResolutionReport = {
            summary,
            actionsTaken,
            outcome,
            submittedAt: new Date(),
            submittedBy: req.user._id
        };

        // Also store in authorityReport for backward compatibility
        incident.authorityReport = {
            summary,
            description: actionsTaken,
            document: reportDocument,
            submittedAt: new Date()
        };

        // Change status to 'Report Submitted' - not resolved yet
        incident.status = 'Report Submitted';

        const updatedIncident = await incident.save();
        console.log('Report submitted successfully, new status:', updatedIncident.status);

        // Notify the citizen
        await createNotification(
            incident.reporter,
            'Report Submitted for Your Incident',
            `The authority has submitted a resolution report for your ${incident.type} incident. Final resolution is pending admin review.`,
            'Incident Update',
            incident._id
        );

        // Notify all admins
        const adminIds = await getAdminIds();
        for (const adminId of adminIds) {
            await createNotification(
                adminId,
                'Incident Report Submitted',
                `Authority submitted a report for the ${incident.type} incident in ${incident.place || 'the reported area'}. Please review and confirm resolution.`,
                'Incident Update',
                incident._id
            );
        }

        res.status(200).json({
            ...updatedIncident.toObject(),
            message: 'Report submitted successfully. Proceed to final resolution.'
        });
    } catch (error) {
        console.error('Error in submitIncidentReport:', error);
        res.status(400).json({ message: error.message });
    }
};

// @desc    Mark incident as resolved (Stage 3)
// @route   PUT /api/incidents/:id/mark-resolved
// @access  Private/Authority
const markIncidentResolved = async (req, res) => {
    try {
        const incident = await Incident.findById(req.params.id);

        if (!incident) {
            res.status(404);
            throw new Error('Incident not found');
        }

        // Only assigned authority can mark as resolved
        if (req.user.role === 'authority' && (!incident.assignedAuthority || incident.assignedAuthority.toString() !== req.user._id.toString())) {
            res.status(403);
            throw new Error('Not authorized to manage this incident');
        }

        // Verify report was submitted first
        if (incident.status !== 'Report Submitted') {
            res.status(400);
            throw new Error('Report must be submitted before marking as resolved');
        }

        incident.status = 'Resolved';
        const updatedIncident = await incident.save();

        // Mark worker as available and update emergency performance if applicable
        if (incident.assignedAuthority) {
            // If this was an emergency, increment their hero count
            if (incident.isEmergency) {
                await User.findByIdAndUpdate(incident.assignedAuthority, { 
                    $inc: { emergencyResolutionsCount: 1 },
                    availabilityStatus: 'Available'
                });
            } else {
                await User.findByIdAndUpdate(incident.assignedAuthority, { 
                    availabilityStatus: 'Available' 
                });
            }
        }

        // Notify the citizen that their incident is resolved
        await createNotification(
            incident.reporter,
            'Your Incident Has Been Resolved',
            `Great news! Your ${incident.type} incident has been successfully resolved by the authority. Thank you for reporting.`,
            'Incident Update',
            incident._id
        );

        // Notify all admins
        const adminIds = await getAdminIds();
        for (const adminId of adminIds) {
            await createNotification(
                adminId,
                'Incident Resolved',
                `The ${incident.type} incident in ${incident.place || 'the reported area'} has been marked as resolved by the assigned authority.`,
                'Incident Update',
                incident._id
            );
        }

        res.status(200).json({
            ...updatedIncident.toObject(),
            message: 'Incident marked as resolved successfully'
        });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

// @desc    Call another authority for assistance
// @route   POST /api/incidents/:id/call-authority
// @access  Private/Authority
const callAuthority = async (req, res) => {
    try {
        const incident = await Incident.findById(req.params.id);

        if (!incident) {
            res.status(404);
            throw new Error('Incident not found');
        }

        // Only assigned authority can call for assistance
        if (req.user.role === 'authority' && (!incident.assignedAuthority || incident.assignedAuthority.toString() !== req.user._id.toString())) {
            res.status(403);
            throw new Error('Not authorized to manage this incident');
        }

        const { authorityId, notes } = req.body;

        if (!authorityId) {
            res.status(400);
            throw new Error('Please provide authority ID');
        }

        // Check if authority exists and is verified
        const authority = await User.findById(authorityId);
        if (!authority || authority.role !== 'authority' || !authority.isVerified) {
            res.status(400);
            throw new Error('Invalid or unverified authority');
        }

        // Check if already called
        const alreadyCalled = (incident.calledAuthorities || []).some(
            ca => ca.authority.toString() === authorityId
        );

        if (alreadyCalled) {
            res.status(400);
            throw new Error('Authority already called for this incident');
        }

        if (!incident.calledAuthorities) incident.calledAuthorities = [];
        incident.calledAuthorities.push({
            authority: authorityId,
            notes: notes || ''
        });

        const updatedIncident = await incident.save();

        // Notify the called authority
        await createNotification(
            authorityId,
            'Assistance Requested',
            `You have been called for assistance on a ${incident.type} incident by ${req.user.name || 'an authority'}. Please respond to the request.`,
            'Incident Update',
            incident._id
        );

        res.status(200).json(updatedIncident);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

// @desc    Respond to assistance request (accept/reject)
// @route   PUT /api/incidents/:id/assistance-response
// @access  Private/Authority
const respondToAssistance = async (req, res) => {
    try {
        const incident = await Incident.findById(req.params.id);

        if (!incident) {
            res.status(404);
            throw new Error('Incident not found');
        }

        const { response, rejectionReason } = req.body;

        if (!response || !['accepted', 'rejected'].includes(response)) {
            res.status(400);
            throw new Error('Please provide a valid response (accepted or rejected)');
        }

        // Find the called authority entry
        const calledAuthorityIndex = (incident.calledAuthorities || []).findIndex(
            ca => ca.authority.toString() === req.user._id.toString()
        );

        if (calledAuthorityIndex === -1) {
            res.status(403);
            throw new Error('You were not called for assistance on this incident');
        }

        // Update the status
        incident.calledAuthorities[calledAuthorityIndex].status = response;

        if (response === 'rejected') {
            if (!rejectionReason || !rejectionReason.trim()) {
                res.status(400);
                throw new Error('Please provide a reason for rejection');
            }
            incident.calledAuthorities[calledAuthorityIndex].rejectionReason = rejectionReason;
        }

        const updatedIncident = await incident.save();

        // Notify the main assigned authority about the response
        if (incident.assignedAuthority) {
            const respondedUser = await User.findById(req.user._id).select('name');
            const responderName = respondedUser?.name || 'The called authority';
            if (response === 'accepted') {
                await createNotification(
                    incident.assignedAuthority,
                    'Assistance Request Accepted',
                    `${responderName} has accepted your assistance request for the ${incident.type} incident.`,
                    'Incident Update',
                    incident._id
                );
            } else {
                await createNotification(
                    incident.assignedAuthority,
                    'Assistance Request Rejected',
                    `${responderName} has rejected your assistance request. Reason: "${rejectionReason}".`,
                    'Incident Update',
                    incident._id
                );
            }
        }

        res.status(200).json(updatedIncident);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

// @desc    Get single incident by ID
// @route   GET /api/incidents/:id
// @access  Private
const getIncidentById = async (req, res) => {
    try {
        const incident = await Incident.findById(req.params.id)
            .populate('reporter', 'name email phoneNumber isVerified')
            .populate('assignedAuthority', 'name email department authorityType phoneNumber assignedDepartment')
            .populate('calledAuthorities.authority', 'name email department phoneNumber')
            .populate('finalResolutionReport.submittedBy', 'name department')
            .populate('assistanceReports.authority', 'name department');

        if (!incident) {
            res.status(404);
            throw new Error('Incident not found');
        }

        // Check authorization
        if (req.user.role === 'citizen' && incident.reporter._id.toString() !== req.user._id.toString()) {
            res.status(403);
            throw new Error('Not authorized to view this incident');
        }

        if (req.user.role === 'authority') {
            const isAssignedAuthority = incident.assignedAuthority && incident.assignedAuthority._id.toString() === req.user._id.toString();
            const isCalledAuthority = (incident.calledAuthorities || []).some(
                ca => ca.authority._id.toString() === req.user._id.toString()
            );

            if (!isAssignedAuthority && !isCalledAuthority) {
                res.status(403);
                throw new Error('Not authorized to view this incident');
            }
        }

        res.status(200).json(incident);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

// @desc    Reject incident (authority rejects assigned incident)
// @route   PUT /api/incidents/:id/reject
// @access  Private/Authority
const rejectIncident = async (req, res) => {
    try {
        const incident = await Incident.findById(req.params.id);

        if (!incident) {
            res.status(404);
            throw new Error('Incident not found');
        }

        // Only assigned authority can reject
        if (req.user.role === 'authority' && (!incident.assignedAuthority || incident.assignedAuthority.toString() !== req.user._id.toString())) {
            res.status(403);
            throw new Error('Not authorized to reject this incident');
        }

        const { reason } = req.body;

        if (!reason || !reason.trim()) {
            res.status(400);
            throw new Error('Please provide a rejection reason');
        }

        // Store rejection details
        incident.rejectionReason = reason;
        incident.rejectedAt = new Date();
        incident.rejectedBy = req.user._id;

        // Reset to Reported status and unassign
        incident.status = 'Reported';
        
        // Mark worker as available
        if (incident.assignedAuthority) {
            await User.findByIdAndUpdate(incident.assignedAuthority, { availabilityStatus: 'Available' });
        }

        incident.assignedAuthority = null;

        const updatedIncident = await incident.save();

        // Notify the citizen reporter
        await createNotification(
            incident.reporter,
            'Incident Rejected by Authority',
            `Your ${incident.type} incident was rejected by the assigned authority. Reason: "${reason}". An admin will reassign it shortly.`,
            'Incident Update',
            incident._id
        );

        // Notify all admins to reassign
        const adminIds = await getAdminIds();
        if (adminIds && adminIds.length > 0) {
            for (const adminId of adminIds) {
                await createNotification(
                    adminId,
                    'Incident Requires Reassignment',
                    `Authority rejected the ${incident.type} incident in ${incident.place || 'the reported area'}. Reason: "${reason}". Please reassign to another authority.`,
                    'Incident Update',
                    incident._id
                );
            }
        }

        res.status(200).json(updatedIncident);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

// @desc    Revoke incident (citizen revokes their own incident)
// @route   PUT /api/incidents/:id/revoke
// @access  Private/Citizen
const revokeIncident = async (req, res) => {
    try {
        const incident = await Incident.findById(req.params.id);

        if (!incident) {
            res.status(404);
            throw new Error('Incident not found');
        }

        // Only the reporter can revoke
        if (incident.reporter.toString() !== req.user._id.toString()) {
            res.status(403);
            throw new Error('Not authorized to revoke this incident');
        }

        // Cannot revoke if it's an emergency
        if (incident.isEmergency) {
            res.status(400);
            throw new Error('Emergency alerts cannot be revoked manually. Please contact support if this was an error.');
        }

        // Check current status and assignment - can only revoke if status is 'Reported' AND no authority is assigned
        if (incident.status !== 'Reported' || incident.assignedAuthority) {
            res.status(400);
            const reasonStr = incident.assignedAuthority ? "already assigned to an authority" : `already ${incident.status.toLowerCase()}`;
            throw new Error(`Cannot revoke incident as it is ${reasonStr}`);
        }

        const { reason } = req.body;
        if (!reason || !reason.trim()) {
            res.status(400);
            throw new Error('Please provide a reason for revocation');
        }

        incident.status = 'Revoked';
        incident.revocationReason = reason;
        incident.revokedAt = new Date();

        // Mark worker as available if assigned
        if (incident.assignedAuthority) {
            await User.findByIdAndUpdate(incident.assignedAuthority, { availabilityStatus: 'Available' });
        }

        const updatedIncident = await incident.save();

        // Notify admins
        const adminIds = await getAdminIds();
        for (const adminId of adminIds) {
            await createNotification(
                adminId,
                'Incident Revoked by Citizen',
                `The ${incident.type} incident in ${incident.place || 'the reported area'} has been revoked by the reporter. Reason: "${reason}".`
            );
        }

        // Notify assigned authority if any
        if (incident.assignedAuthority) {
            await createNotification(
                incident.assignedAuthority,
                'Assigned Incident Revoked',
                `The ${incident.type} incident in ${incident.place || 'the reported area'} you were assigned to has been revoked by the citizen. Reason: "${reason}".`
            );
        }

        res.status(200).json(updatedIncident);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

// @desc    Submit assistance report (called authority submits report)
// @access  Private/Authority
const submitAssistanceReport = async (req, res) => {
    try {
        const incident = await Incident.findById(req.params.id);

        if (!incident) {
            res.status(404);
            throw new Error('Incident not found');
        }

        // Check if user is a called authority who has accepted
        const calledAuthorityEntry = (incident.calledAuthorities || []).find(
            ca => ca.authority.toString() === req.user._id.toString() && ca.status === 'accepted'
        );

        if (!calledAuthorityEntry) {
            res.status(403);
            throw new Error('You must be an accepted called authority to submit a report');
        }

        const { summary } = req.body;

        if (!summary || !summary.trim()) {
            res.status(400);
            throw new Error('Please provide a report summary');
        }

        // Check if document was uploaded
        const reportDocument = req.file ? req.file.path : null;

        // Add to assistance reports
        if (!incident.assistanceReports) incident.assistanceReports = [];
        incident.assistanceReports.push({
            authority: req.user._id,
            summary,
            document: reportDocument,
            submittedAt: new Date()
        });

        const updatedIncident = await incident.save();
        res.status(200).json(updatedIncident);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

// @desc    Rate authority performance (after resolution)
// @route   PUT /api/incidents/:id/rate-authority
// @access  Private/Citizen (only for their own incidents)
const rateAuthority = async (req, res) => {
    try {
        const incident = await Incident.findById(req.params.id);

        if (!incident) {
            res.status(404);
            throw new Error('Incident not found');
        }

        // Only citizens can rate (for their own incidents)
        if (req.user.role !== 'citizen') {
            res.status(403);
            throw new Error('Only citizens can rate authorities');
        }

        // Check authorization: Citizen can only rate their own incidents
        if (incident.reporter.toString() !== req.user._id.toString()) {
            res.status(403);
            throw new Error('Not authorized to rate this incident');
        }

        // Check if incident is resolved
        if (incident.status !== 'Resolved') {
            res.status(400);
            throw new Error('Can only rate authorities after incident is resolved');
        }

        // Check if already rated
        if (incident.authorityRating && incident.authorityRating.rating) {
            res.status(400);
            throw new Error('This incident has already been rated');
        }

        const { rating, comment } = req.body;

        if (!rating || rating < 1 || rating > 5) {
            res.status(400);
            throw new Error('Rating must be between 1 and 5 stars');
        }

        if (!incident.assignedAuthority) {
            res.status(400);
            throw new Error('No authority assigned to this incident');
        }

        // Update incident with rating
        incident.authorityRating = {
            rating,
            ratedBy: req.user._id,
            ratedAt: new Date(),
            comment: comment || ''
        };

        await incident.save();

        // Update authority's average rating
        const authority = await User.findById(incident.assignedAuthority);
        if (authority) {
            const newTotal = authority.averageRating * authority.ratingCount + rating;
            const newCount = authority.ratingCount + 1;

            authority.averageRating = parseFloat((newTotal / newCount).toFixed(2));
            authority.totalRatings = newTotal;
            authority.ratingCount = newCount;

            await authority.save();
        }

        // Notify the authority about the rating
        await createNotification(
            incident.assignedAuthority,
            `You received a ${rating}-star rating!`,
            `You have been rated ${rating} stars for the ${incident.type} incident in ${incident.place || 'the reported area'}. ${comment ? 'Comment: ' + comment : ''}`
        );

        res.status(200).json({
            message: 'Authority rated successfully',
            rating: incident.authorityRating,
            authorityStats: {
                averageRating: authority?.averageRating,
                ratingCount: authority?.ratingCount
            }
        });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

module.exports = {
    getIncidents,
    createIncident,
    updateIncidentStatus,
    assignIncidentToAuthority,
    getNearbyAuthorities,
    updateVisitLocation,
    submitIncidentReport,
    callAuthority,
    respondToAssistance,
    getIncidentById,
    rejectIncident,
    submitAssistanceReport,
    markIncidentResolved,
    rateAuthority,
    revokeIncident,
};
