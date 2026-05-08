const express = require('express');
const router = express.Router();
const { getUsers, updateUserRole, deleteUser, updateProfile, verifyUser, rejectUser, getDepartments, getDepartmentWorkers } = require('../controllers/userController');
const { protect, authorize } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

// Custom middleware to handle optional file upload
const optionalUpload = (req, res, next) => {
    const uploadMiddleware = upload.single('idCardDocument');
    uploadMiddleware(req, res, (err) => {
        if (err) {
            // Log error but don't fail - file is optional for updates
            console.log('File upload error (optional):', err.message);
        }
        // Continue regardless of file upload success
        next();
    });
};

router.route('/departments')
    .get(getDepartments);

router.route('/department/workers')
    .get(protect, authorize('authority', 'admin'), getDepartmentWorkers);

router.route('/')
    .get(protect, authorize('admin', 'authority', 'citizen'), getUsers);

router.route('/profile')
    .put(protect, authorize('citizen', 'authority'), optionalUpload, updateProfile);

router.route('/:id/verify')
    .put(protect, authorize('admin', 'authority'), verifyUser);

router.route('/:id/reject')
    .put(protect, authorize('admin', 'authority'), rejectUser);

router.route('/:id/role')
    .put(protect, authorize('admin'), updateUserRole);

router.route('/:id')
    .delete(protect, authorize('admin'), deleteUser);

module.exports = router;
