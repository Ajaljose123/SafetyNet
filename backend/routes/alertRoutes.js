const express = require('express');
const router = express.Router();
const { getAlerts, createAlert, acceptAlert, updateAlertStatus } = require('../controllers/alertController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.route('/')
    .get(protect, getAlerts)
    .post(protect, createAlert); // Anyone can create an emergency alert

router.route('/:id/accept')
    .put(protect, authorize('authority', 'admin'), acceptAlert);

router.route('/:id/status')
    .put(protect, authorize('authority', 'admin'), updateAlertStatus);

module.exports = router;
