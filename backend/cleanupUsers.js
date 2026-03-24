const mongoose = require('mongoose');
const User = require('./models/User');
const connectDB = require('./config/db');

const cleanupUsers = async () => {
    try {
        await connectDB();
        console.log('Connected to database');

        // Find super admin (role = 'admin') - keep this user
        const superAdmin = await User.findOne({ role: 'admin' });
        
        if (!superAdmin) {
            console.log('No super admin found. Keeping all users.');
            process.exit(0);
        }

        console.log(`Super admin found: ${superAdmin.email} (${superAdmin.name})`);
        console.log(`Super admin ID: ${superAdmin._id}`);

        // Delete all users except the super admin
        const result = await User.deleteMany({ 
            _id: { $ne: superAdmin._id } 
        });

        console.log(`\nDeleted ${result.deletedCount} user(s)`);
        console.log('Kept super admin user');
        console.log('\nCleanup completed successfully!');
        process.exit(0);
    } catch (error) {
        console.error('Error cleaning up users:', error);
        process.exit(1);
    }
};

cleanupUsers();
