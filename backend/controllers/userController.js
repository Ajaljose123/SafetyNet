const User = require('../models/User');

// @desc    Get all users
// @route   GET /api/users
// @access  Private/Admin
const getUsers = async (req, res) => {
    try {
        const users = await User.find({ email: { $ne: 'admin@admin.com' } })
            .select('-password')
            .populate('assignedDepartment', 'name');
        res.status(200).json(users);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

// @desc    Get all available departments (stations)
// @route   GET /api/users/departments
// @access  Public
const getDepartments = async (req, res) => {
    try {
        const departments = await User.find({
            role: 'authority',
            department: { $ne: 'Social Worker' },
            assignedDepartment: null
        }).select('_id name email department place district');
        res.status(200).json(departments);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

// @desc    Get workers for a department authority
// @route   GET /api/users/department/workers
// @access  Private/Authority
const getDepartmentWorkers = async (req, res) => {
    try {
        const Incident = require('../models/Incident');
        
        // If the user is a Station Authority (assignedDepartment is null), 
        // fetch workers assigned to them. 
        // If the user is a normal worker, fetch workers assigned to their Station Authority.
        const stationAuthorityId = req.user.assignedDepartment ? req.user.assignedDepartment : req.user._id;

        const workers = await User.find({
            role: 'authority',
            assignedDepartment: stationAuthorityId
        }).select('-password');
        
        const workersWithIncidents = await Promise.all(workers.map(async (worker) => {
            const workerObj = worker.toObject();
            if (worker.availabilityStatus === 'Busy') {
                const currentIncident = await Incident.findOne({
                    assignedAuthority: worker._id,
                    status: { $in: ['Assigned', 'In Progress', 'Visit Place', 'Report Submitted'] }
                }).select('_id type description status');
                workerObj.currentIncident = currentIncident;
            }
            return workerObj;
        }));

        res.status(200).json(workersWithIncidents);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

// @desc    Update user role
// @route   PUT /api/users/:id/role
// @access  Private/Admin
const updateUserRole = async (req, res) => {
    try {
        const user = await User.findById(req.params.id);

        if (!user) {
            res.status(404);
            throw new Error('User not found');
        }

        user.role = req.body.role;
        const updatedUser = await user.save();

        res.status(200).json({
            _id: updatedUser._id,
            name: updatedUser.name,
            email: updatedUser.email,
            role: updatedUser.role
        });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

// @desc    Delete user
// @route   DELETE /api/users/:id
// @access  Private/Admin
const deleteUser = async (req, res) => {
    try {
        const user = await User.findById(req.params.id);

        if (!user) {
            res.status(404);
            throw new Error('User not found');
        }

        await user.deleteOne();

        res.status(200).json({ id: req.params.id });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

// @desc    Update user profile (phone number and id card)
// @route   PUT /api/users/profile
// @access  Private (Citizen/Authority)
const updateProfile = async (req, res) => {
    try {
        console.log('Update profile request received:', req.body);
        console.log('File:', req.file);
        
        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        if (req.body.name) user.name = req.body.name;
        if (req.body.district) user.district = req.body.district;
        if (req.body.place) user.place = req.body.place;

        if (req.body.phoneNumber) {
            user.phoneNumber = req.body.phoneNumber;
        }

        if (req.body.locationLat && req.body.locationLng) {
            user.location = {
                lat: parseFloat(req.body.locationLat),
                lng: parseFloat(req.body.locationLng)
            };
        }

        if (req.file) {
            user.idCardDocument = req.file.path.replace(/\\/g, '/');
        }

        const updatedUser = await user.save();
        console.log('User updated successfully:', updatedUser._id);

        res.status(200).json({
            _id: updatedUser._id,
            name: updatedUser.name,
            email: updatedUser.email,
            role: updatedUser.role,
            phoneNumber: updatedUser.phoneNumber,
            idCardDocument: updatedUser.idCardDocument,
            isVerified: updatedUser.isVerified,
            district: updatedUser.district,
            place: updatedUser.place,
            location: updatedUser.location
        });
    } catch (error) {
        console.error('Update profile error:', error);
        res.status(400).json({ message: error.message });
    }
};

// @desc    Verify user
// @route   PUT /api/users/:id/verify
// @access  Private/Admin
const verifyUser = async (req, res) => {
    try {
        const user = await User.findById(req.params.id);

        if (!user) {
            res.status(404);
            throw new Error('User not found');
        }

        if (req.user.role === 'authority' && (!user.assignedDepartment || user.assignedDepartment.toString() !== req.user._id.toString())) {
            res.status(403);
            throw new Error('Not authorized to verify this user');
        }

        if (req.user.role === 'admin' && user.role === 'authority' && user.assignedDepartment) {
            res.status(403);
            throw new Error('Sub-authorities must be verified by their respective Station Authority, not Admin.');
        }

        user.isVerified = true;
        const updatedUser = await user.save();

        res.status(200).json({
            _id: updatedUser._id,
            name: updatedUser.name,
            email: updatedUser.email,
            role: updatedUser.role,
            isVerified: updatedUser.isVerified,
            district: updatedUser.district,
            place: updatedUser.place,
            location: updatedUser.location
        });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

// @desc    Reject user verification
// @route   PUT /api/users/:id/reject
// @access  Private/Admin
const rejectUser = async (req, res) => {
    try {
        const user = await User.findById(req.params.id);

        if (!user) {
            res.status(404);
            throw new Error('User not found');
        }

        if (req.user.role === 'authority' && (!user.assignedDepartment || user.assignedDepartment.toString() !== req.user._id.toString())) {
            res.status(403);
            throw new Error('Not authorized to reject this user');
        }

        if (req.user.role === 'admin' && user.role === 'authority' && user.assignedDepartment) {
            res.status(403);
            throw new Error('Sub-authorities must be rejected by their respective Station Authority, not Admin.');
        }

        user.isVerified = false;
        user.idCardDocument = ''; // reset document to force re-upload
        user.rejectionReason = req.body.reason || 'Verification rejected by admin';
        user.rejectedAt = new Date();
        const updatedUser = await user.save();

        res.status(200).json({
            _id: updatedUser._id,
            name: updatedUser.name,
            email: updatedUser.email,
            role: updatedUser.role,
            isVerified: updatedUser.isVerified,
            district: updatedUser.district,
            place: updatedUser.place,
            location: updatedUser.location,
            rejectionReason: updatedUser.rejectionReason,
            rejectedAt: updatedUser.rejectedAt
        });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

module.exports = {
    getUsers,
    updateUserRole,
    deleteUser,
    updateProfile,
    verifyUser,
    rejectUser,
    getDepartments,
    getDepartmentWorkers,
};
