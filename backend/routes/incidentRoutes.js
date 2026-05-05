const express = require('express');
const router = express.Router();
const { getIncidents, createIncident, updateIncidentStatus, assignIncidentToAuthority, getNearbyAuthorities, updateVisitLocation, submitIncidentReport, callAuthority, respondToAssistance, getIncidentById, rejectIncident, submitAssistanceReport, markIncidentResolved, rateAuthority, revokeIncident } = require('../controllers/incidentController');
const { protect, authorize } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

router.route('/')
    .get(protect, getIncidents)
    .post(protect, authorize('citizen', 'authority', 'admin'), upload.single('evidence'), createIncident);

router.route('/:id')
    .get(protect, getIncidentById);

router.route('/:id/status')
    .put(protect, authorize('authority', 'admin'), updateIncidentStatus);

router.route('/:id/assign')
    .put(protect, authorize('admin', 'authority'), assignIncidentToAuthority);

router.route('/:id/nearby-authorities')
    .get(protect, authorize('admin', 'authority'), getNearbyAuthorities);

// Workflow routes - 3 Stage Process
// Stage 1: Visit Place (verify location)
router.route('/:id/visit-location')
    .put(protect, authorize('authority', 'admin'), updateVisitLocation);

// Stage 2: Submit Report (creates report, changes status to 'Report Submitted')
router.route('/:id/submit-report')
    .put(protect, authorize('authority', 'admin'), upload.single('reportDocument'), submitIncidentReport);

// Stage 3: Mark Resolved (final step)
router.route('/:id/mark-resolved')
    .put(protect, authorize('authority', 'admin'), markIncidentResolved);

// Legacy route for backward compatibility
router.route('/:id/report')
    .put(protect, authorize('authority', 'admin'), upload.single('reportDocument'), submitIncidentReport);

router.route('/:id/call-authority')
    .post(protect, authorize('authority', 'admin'), callAuthority);

router.route('/:id/assistance-response')
    .put(protect, authorize('authority'), respondToAssistance);

router.route('/:id/reject')
    .put(protect, authorize('authority'), rejectIncident);

router.route('/:id/assistance-report')
    .put(protect, authorize('authority'), upload.single('reportDocument'), submitAssistanceReport);

// Citizen rating route (after resolution)
router.route('/:id/rate-authority')
    .put(protect, authorize('citizen'), rateAuthority);

// Citizen revocation route
router.route('/:id/revoke')
    .put(protect, authorize('citizen'), revokeIncident);

module.exports = router;
