const Alert = require('../models/Alert');
const Incident = require('../models/Incident');
const User = require('../models/User');
const Notification = require('../models/Notification');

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

// Find nearest authorities by department
const findNearestAuthorities = async (alertLat, alertLng, department, excludeIds = []) => {
    // Get all verified authorities of the specified department with location data
    const authorities = await User.find({
        role: 'authority',
        department: department,
        isVerified: true,
        'location.lat': { $ne: null },
        'location.lng': { $ne: null },
        _id: { $nin: excludeIds }
    });

    // Calculate distance for each authority and sort
    const authoritiesWithDistance = authorities.map(authority => ({
        ...authority.toObject(),
        distance: calculateDistance(
            alertLat,
            alertLng,
            authority.location.lat,
            authority.location.lng
        )
    }));

    // Sort by distance (nearest first)
    authoritiesWithDistance.sort((a, b) => a.distance - b.distance);

    return authoritiesWithDistance;
};

// Check if authority is currently engaged on an active incident
const isAuthorityEngaged = async (authorityId) => {
    const activeIncident = await Incident.findOne({
        assignedAuthority: authorityId,
        status: { $in: ['Assigned', 'In Progress', 'Visit Place'] }
    });
    return activeIncident;
};

// Create incident from emergency alert
const createIncidentFromAlert = async (alert, authorityId, department) => {
    // Map alert type to incident type
    const typeMapping = {
        'Active Shooter': 'Assault',
        'Natural Disaster': 'Accident',
        'Severe Weather': 'Accident',
        'Immediate Threat': 'Assault'
    };

    const incident = await Incident.create({
        reporter: alert.sender,
        type: typeMapping[alert.type] || 'Accident',
        targetDepartment: department,
        description: `[EMERGENCY ALERT] ${alert.type}: ${alert.description}`,
        location: alert.location,
        locationName: 'Emergency Location',
        status: 'Assigned',
        assignedAuthority: authorityId,
        // Mark as high priority emergency
        isEmergency: true,
        emergencyAlertId: alert._id
    });

    return incident;
};

// Reassign existing incident to another available authority
const reassignExistingIncident = async (incident, currentAuthorityId) => {
    // Find available authorities of the same department who are not engaged
    const sameDeptAuthorities = await User.find({
        role: 'authority',
        department: incident.targetDepartment,
        isVerified: true,
        _id: { $ne: currentAuthorityId }
    });

    // Check which authorities are available (not engaged)
    const availableAuthorities = [];
    for (const auth of sameDeptAuthorities) {
        const engaged = await isAuthorityEngaged(auth._id);
        if (!engaged) {
            availableAuthorities.push(auth);
        }
    }

    if (availableAuthorities.length === 0) {
        // No available authorities - notify admin
        const admins = await User.find({ role: 'admin' });
        await Promise.all(admins.map(admin => 
            Notification.create({
                recipient: admin._id,
                title: 'Incident Reassignment Failed',
                message: `Could not reassign incident "${incident.type}". No available ${incident.targetDepartment} authorities.`,
                type: 'System Message',
                relatedId: incident._id
            })
        ));
        return null;
    }

    // Find nearest available authority to incident location
    const authoritiesWithDistance = availableAuthorities.map(auth => ({
        ...auth.toObject(),
        distance: calculateDistance(
            incident.location.lat,
            incident.location.lng,
            auth.location.lat,
            auth.location.lng
        )
    }));
    authoritiesWithDistance.sort((a, b) => a.distance - b.distance);

    const newAuthority = authoritiesWithDistance[0];

    // Update incident with new assignment
    incident.assignedAuthority = newAuthority._id;
    await incident.save();

    // Notify new authority
    await Notification.create({
        recipient: newAuthority._id,
        title: 'Incident Reassigned - URGENT',
        message: `An incident has been reassigned to you due to emergency priority: "${incident.type}" - ${incident.description}. Please respond immediately.`,
        type: 'Incident Update',
        relatedId: incident._id
    });

    return newAuthority;
};

// Reassign authority to next nearest available for emergency
const reassignAuthority = async (alert, department, currentAuthorityId) => {
    const alertLat = alert.location.lat;
    const alertLng = alert.location.lng;
    
    // Get already assigned authority IDs to exclude
    const excludeIds = (alert.assignedAuthorities || []).map(a => a.authority.toString());
    
    // Find next nearest authority
    const availableAuthorities = await findNearestAuthorities(alertLat, alertLng, department, excludeIds);
    
    if (availableAuthorities.length === 0) {
        // No more authorities available, notify admin
        const admins = await User.find({ role: 'admin' });
        if (admins && admins.length > 0) {
            const adminNotifications = admins.map(admin => 
                Notification.create({
                    recipient: admin._id,
                    title: 'Emergency Alert - No Available Authority',
                    message: `No available ${department} authorities to respond to emergency alert: "${alert.type}". All assigned authorities failed to respond within 10 minutes.`,
                    type: 'Emergency Alert',
                    relatedId: alert._id
                })
            );
            await Promise.all(adminNotifications);
        }
        return null;
    }
    
    const newAuthority = availableAuthorities[0];
    const deadline = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes from now
    
    // Update alert with new assignment
    const assignmentIndex = (alert.assignedAuthorities || []).findIndex(
        a => a.department === department && a.authority.toString() === currentAuthorityId.toString()
    );
    
    if (assignmentIndex !== -1) {
        if (!alert.assignedAuthorities) alert.assignedAuthorities = [];
        alert.assignedAuthorities[assignmentIndex] = {
            authority: newAuthority._id,
            department: department,
            assignedAt: new Date(),
            accepted: false,
            acceptedAt: null,
            responseDeadline: deadline
        };
    } else {
        if (!alert.assignedAuthorities) alert.assignedAuthorities = [];
        alert.assignedAuthorities.push({
            authority: newAuthority._id,
            department: department,
            assignedAt: new Date(),
            accepted: false,
            acceptedAt: null,
            responseDeadline: deadline
        });
    }
    
    await alert.save();
    
    // Notify new authority
    await Notification.create({
        recipient: newAuthority._id,
        title: 'Emergency Alert Assigned - URGENT',
        message: `You have been assigned to an emergency alert: "${alert.type}" - ${alert.description}. Distance: ${newAuthority.distance.toFixed(2)} km. You have 10 minutes to accept.`,
        type: 'Emergency Alert',
        relatedId: alert._id
    });
    
    return newAuthority;
};

// Check and reassign expired alerts
const checkAndReassignExpiredAlerts = async () => {
    try {
        const now = new Date();
        const alerts = await Alert.find({
            status: 'Active',
            'assignedAuthorities.accepted': false,
            'assignedAuthorities.responseDeadline': { $lt: now }
        }).populate('assignedAuthorities.authority', 'name email department');
        
        for (const alert of alerts) {
            for (const assignment of alert.assignedAuthorities) {
                if (!assignment.accepted && assignment.responseDeadline < now) {
                    // Reassign to next available authority
                    await reassignAuthority(alert, assignment.department, assignment.authority);
                }
            }
        }
    } catch (error) {
        console.error('Error in checkAndReassignExpiredAlerts:', error);
        // Don't throw - allow the getAlerts to continue
    }
};

// @desc    Get all alerts
// @route   GET /api/alerts
// @access  Private
const getAlerts = async (req, res) => {
    try {
        // First check for expired assignments
        await checkAndReassignExpiredAlerts();
        
        let query = {};
        if (req.user.role === 'authority') {
            if (!req.user.assignedDepartment) {
                // Main authorities (stations) can see all alerts assigned to their department
                query['assignedAuthorities.department'] = req.user.department;
            } else {
                // Sub-authorities only see alerts they are specifically assigned to
                query['assignedAuthorities.authority'] = req.user._id;
            }
        } else if (req.user.role === 'citizen') {
            // Citizens only see alerts they reported
            query.sender = req.user._id;
        }

        let alerts = await Alert.find(query)
            .populate('sender', 'name email role')
            .populate('assignedAuthorities.authority', 'name email department phoneNumber');
        
        // Filter and enrich alerts
        const enrichedAlerts = await Promise.all(alerts.map(async (alert) => {
            const alertObj = alert.toObject();
            
            // Clean up invalid assignments
            if (alertObj.assignedAuthorities) {
                alertObj.assignedAuthorities = alertObj.assignedAuthorities.filter(auth => 
                    auth.authority && auth.responseDeadline
                );
            }

            // Check for related incidents to see if a report has been submitted
            const relatedIncidents = await Incident.find({ emergencyAlertId: alert._id });
            const hasReport = relatedIncidents.some(inc => 
                inc.status === 'Report Submitted' || inc.status === 'Resolved'
            );
            
            alertObj.incidentReported = hasReport;
            alertObj.relatedIncidentsCount = relatedIncidents.length;

            return alertObj;
        }));

        // Filter out "Resolved" alerts that don't have a report (orphaned records)
        // Only applies if the user is not an admin (admins might need to see them for cleanup)
        const finalAlerts = enrichedAlerts.filter(alert => {
            if (alert.status === 'Resolved' && !alert.incidentReported && req.user.role !== 'admin') {
                return false;
            }
            return true;
        });
        
        res.status(200).json(finalAlerts);
    } catch (error) {
        console.error('Error in getAlerts:', error);
        res.status(400).json({ message: error.message });
    }
};

// @desc    Create alert
// @route   POST /api/alerts
// @access  Private
const createAlert = async (req, res) => {
    try {
        const { type, description, lat, lng } = req.body;
        const deadline = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes from now

        // Find nearest Police and Social Worker
        const nearestPolice = await findNearestAuthorities(lat, lng, 'Police');
        const nearestSocialWorkers = await findNearestAuthorities(lat, lng, 'Social Worker');

        // Prepare assigned authorities array
        const assignedAuthorities = [];
        const notificationPromises = [];
        
        // Helper to assign to station and all its workers
        const assignToStationAndWorkers = async (stations, deptName) => {
            if (stations.length === 0) return;
            
            const station = stations[0]; // Take nearest station
            
            // Note: We no longer add the station itself to assignedAuthorities
            // as per user request. Main authorities view cases via department filter.
            
            notificationPromises.push(
                Notification.create({
                    recipient: station._id,
                    title: 'Emergency Alert Assigned - URGENT',
                    message: `Your station has been assigned to an emergency alert: "${type}". Please dispatch workers immediately.`,
                    type: 'Emergency Alert'
                    // relatedId will be updated after alert creation
                })
            );

            // Find all sub authorities for this station
            const workers = await User.find({
                role: 'authority',
                assignedDepartment: station._id,
                isVerified: true
            });

            for (const worker of workers) {
                assignedAuthorities.push({
                    authority: worker._id,
                    department: deptName,
                    assignedAt: new Date(),
                    accepted: false,
                    acceptedAt: null,
                    responseDeadline: deadline
                });

                notificationPromises.push(
                    Notification.create({
                        recipient: worker._id,
                        title: 'Emergency Alert - URGENT',
                        message: `You have been auto-assigned to an emergency alert: "${type}" - ${description}. Distance to station: ${station.distance.toFixed(2)} km. First responder to accept gets the case!`,
                        type: 'Emergency Alert'
                        // relatedId will be updated after alert creation
                    })
                );
            }
        };

        // Separate stations from workers in the nearest results
        const mainPoliceStations = nearestPolice.filter(a => !a.assignedDepartment);
        const mainSocialStations = nearestSocialWorkers.filter(a => !a.assignedDepartment);

        // If no stations found, fallback to nearest individual authorities
        if (mainPoliceStations.length === 0 && nearestPolice.length > 0) {
            assignedAuthorities.push({
                authority: nearestPolice[0]._id,
                department: 'Police',
                assignedAt: new Date(),
                accepted: false,
                acceptedAt: null,
                responseDeadline: deadline
            });
        } else {
            await assignToStationAndWorkers(mainPoliceStations, 'Police');
        }

        if (mainSocialStations.length === 0 && nearestSocialWorkers.length > 0) {
            assignedAuthorities.push({
                authority: nearestSocialWorkers[0]._id,
                department: 'Social Worker',
                assignedAt: new Date(),
                accepted: false,
                acceptedAt: null,
                responseDeadline: deadline
            });
        } else {
            await assignToStationAndWorkers(mainSocialStations, 'Social Worker');
        }

        // Create the alert with assigned authorities
        const alert = await Alert.create({
            sender: req.user.id,
            type,
            description,
            location: { lat, lng },
            assignedAuthorities
        });

        // Update notification relatedId with the actual alert ID
        for (const promise of notificationPromises) {
            const notification = await promise;
            notification.relatedId = alert._id;
            await notification.save();
        }

        // Populate the alert with assigned authority details before sending response
        const populatedAlert = await Alert.findById(alert._id)
            .populate('sender', 'name email role')
            .populate('assignedAuthorities.authority', 'name email department phoneNumber');

        res.status(201).json(populatedAlert);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

// @desc    Accept alert assignment
// @route   PUT /api/alerts/:id/accept
// @access  Private/Authority
const acceptAlert = async (req, res) => {
    try {
        const alert = await Alert.findById(req.params.id);

        if (!alert) {
            res.status(404);
            throw new Error('Alert not found');
        }

        const authorityId = req.user.id;
        const assignmentIndex = alert.assignedAuthorities.findIndex(
            a => a.authority.toString() === authorityId
        );

        if (assignmentIndex === -1) {
            res.status(403);
            throw new Error('You are not assigned to this alert');
        }

        const assignment = alert.assignedAuthorities[assignmentIndex];
        const department = assignment.department;
        
        // Check if deadline has passed
        if (new Date() > assignment.responseDeadline) {
            res.status(400);
            throw new Error('Response deadline has passed. The alert has been reassigned.');
        }

        // Check if already accepted
        if (assignment.accepted) {
            res.status(400);
            throw new Error('You have already accepted this alert');
        }

        // NEW: Check if anyone else from the same department has already accepted
        const alreadyAcceptedInDept = alert.assignedAuthorities.some(
            a => a.department === department && a.accepted === true
        );
        if (alreadyAcceptedInDept) {
            res.status(400);
            throw new Error(`This alert has already been accepted by another responder from the ${department} department.`);
        }

        // Check if authority is already engaged on another incident
        // Main authorities (assignedDepartment == null) can handle multiple cases
        // Sub-authorities (assignedDepartment != null) can only handle one at a time
        if (req.user.assignedDepartment) {
            const existingIncident = await isAuthorityEngaged(authorityId);
            
            if (existingIncident) {
                res.status(400);
                throw new Error('You are already engaged on an active incident. Sub-authorities can only handle one case at a time.');
            }
        }

        // Mark alert as accepted
        alert.assignedAuthorities[assignmentIndex].accepted = true;
        alert.assignedAuthorities[assignmentIndex].acceptedAt = new Date();
        await alert.save();

        // Create incident from alert for workflow tracking
        const incident = await createIncidentFromAlert(alert, authorityId, department);

        // Notify sender that authority has accepted
        await Notification.create({
            recipient: alert.sender,
            title: 'Authority Responding to Emergency',
            message: `${req.user.name} (${department}) has accepted and is responding to your emergency alert: "${alert.type}"`,
            type: 'Emergency Alert',
            relatedId: alert._id
        });

        // Notify authority about incident creation
        await Notification.create({
            recipient: authorityId,
            title: 'Emergency Incident Created',
            message: `An incident has been created from the emergency alert. ${incident.type} incident in ${incident.place || 'the reported area'}. Please follow the standard incident workflow with HIGH PRIORITY.`,
            type: 'Incident Update',
            relatedId: incident._id
        });

        const populatedAlert = await Alert.findById(alert._id)
            .populate('sender', 'name email role')
            .populate('assignedAuthorities.authority', 'name email department phoneNumber');

        res.status(200).json({
            alert: populatedAlert,
            incident: incident,
            message: 'Emergency accepted. An incident has been created. Follow the incident workflow with high priority.'
        });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

// @desc    Update alert status
// @route   PUT /api/alerts/:id/status
// @access  Private/Authority/Admin (Only Admin can resolve emergency alerts)
const updateAlertStatus = async (req, res) => {
    try {
        const alert = await Alert.findById(req.params.id);

        if (!alert) {
            res.status(404);
            throw new Error('Alert not found');
        }

        // Only admins can mark emergency alerts as resolved
        if (req.body.status === 'Resolved') {
            if (req.user.role !== 'admin') {
                res.status(403);
                throw new Error('Only admins can mark emergency alerts as resolved. Authorities must complete their workflow first.');
            }
            // Check if all related incidents are resolved
            const relatedIncidents = await Incident.find({ emergencyAlertId: alert._id });
            
            if (relatedIncidents.length === 0) {
                res.status(400);
                throw new Error('Cannot resolve an alert which has not been accepted by any authority. Revoke it instead if it was a false alarm.');
            }

            const unresolvedIncidents = relatedIncidents.filter(inc => inc.status !== 'Resolved');
            if (unresolvedIncidents.length > 0) {
                res.status(400);
                throw new Error('All assigned authorities must resolve their incidents before the alert can be marked as resolved.');
            }
        }

        alert.status = req.body.status;
        const updatedAlert = await alert.save();

        res.status(200).json(updatedAlert);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

// @desc    Revoke emergency alert (citizen only)
// @route   PUT /api/alerts/:id/revoke
// @access  Private/Citizen (sender only)
const revokeAlert = async (req, res) => {
    try {
        const alert = await Alert.findById(req.params.id);

        if (!alert) {
            res.status(404);
            throw new Error('Alert not found');
        }

        // Only the sender (citizen) can revoke the alert
        if (alert.sender.toString() !== req.user._id.toString()) {
            res.status(403);
            throw new Error('Only the citizen who created the alert can revoke it');
        }

        // Check if alert is still active
        if (alert.status !== 'Active') {
            res.status(400);
            throw new Error('Only active alerts can be revoked');
        }

        const { reason } = req.body;

        if (!reason || !reason.trim()) {
            res.status(400);
            throw new Error('Please provide a reason for revocation');
        }

        // Update alert with revocation details
        alert.status = 'Revoked';
        alert.revokedBy = req.user._id;
        alert.revokedAt = new Date();
        alert.revocationReason = reason;

        const updatedAlert = await alert.save();

        // Notify all assigned authorities
        const notificationPromises = alert.assignedAuthorities.map(assignment => 
            Notification.create({
                recipient: assignment.authority,
                title: 'Emergency Alert Revoked',
                message: `The emergency alert "${alert.type}" has been revoked by the sender. Reason: ${reason}`,
                type: 'Emergency Alert',
                relatedId: alert._id
            })
        );

        await Promise.all(notificationPromises);

        // Notify admins
        const admins = await User.find({ role: 'admin' });
        const adminNotifications = admins.map(admin =>
            Notification.create({
                recipient: admin._id,
                title: 'Emergency Alert Revoked',
                message: `Citizen ${req.user.name} revoked emergency alert "${alert.type}". Reason: ${reason}`,
                type: 'Emergency Alert',
                relatedId: alert._id
            })
        );
        await Promise.all(adminNotifications);

        res.status(200).json({
            alert: updatedAlert,
            message: 'Emergency alert revoked successfully'
        });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

// @desc    Delete emergency alert (admin only)
// @route   DELETE /api/alerts/:id
// @access  Private/Admin
const deleteAlert = async (req, res) => {
    try {
        const alert = await Alert.findById(req.params.id);

        if (!alert) {
            res.status(404);
            throw new Error('Alert not found');
        }

        // Only admins can delete alerts
        if (req.user.role !== 'admin') {
            res.status(403);
            throw new Error('Only admins can delete emergency alerts');
        }

        // Get alert details before deletion
        const alertType = alert.type;
        const alertSender = alert.sender;
        const assignedAuthorities = alert.assignedAuthorities || [];

        // Delete related incidents
        await Incident.deleteMany({ emergencyAlertId: alert._id });

        // Delete the alert
        await Alert.findByIdAndDelete(req.params.id);

        // Notify sender
        await Notification.create({
            recipient: alertSender,
            title: 'Emergency Alert Deleted',
            message: `Your emergency alert "${alertType}" has been deleted by an admin.`,
            type: 'System Message',
            relatedId: alert._id
        });

        // Notify all assigned authorities
        const notificationPromises = assignedAuthorities.map(assignment => 
            Notification.create({
                recipient: assignment.authority,
                title: 'Emergency Alert Deleted',
                message: `The emergency alert "${alertType}" has been deleted by an admin.`,
                type: 'System Message',
                relatedId: alert._id
            })
        );

        await Promise.all(notificationPromises);

        res.status(200).json({
            message: 'Emergency alert and related incidents deleted successfully'
        });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

module.exports = {
    getAlerts,
    createAlert,
    acceptAlert,
    updateAlertStatus,
    revokeAlert,
    deleteAlert,
};
