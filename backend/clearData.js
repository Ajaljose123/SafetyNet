require('dotenv').config();
const mongoose = require('mongoose');
const Incident = require('./models/Incident');
const Alert = require('./models/Alert');
const Notification = require('./models/Notification');
const connectDB = require('./config/db');

const fs = require('fs');
const path = require('path');

const clearData = async () => {
    try {
        await connectDB();
        console.log('Connected to database');

        const incidentResult = await Incident.deleteMany({});
        console.log(`Cleared ${incidentResult.deletedCount} incidents`);

        const alertResult = await Alert.deleteMany({});
        console.log(`Cleared ${alertResult.deletedCount} emergency alerts`);

        const notificationResult = await Notification.deleteMany({});
        console.log(`Cleared ${notificationResult.deletedCount} notifications`);

        // Clear physical files from uploads
        const uploadsDir = path.join(__dirname, 'uploads');
        if (fs.existsSync(uploadsDir)) {
            const files = fs.readdirSync(uploadsDir);
            let deletedFilesCount = 0;
            files.forEach(file => {
                if (file.startsWith('evidence-') || file.startsWith('reportDocument-')) {
                    fs.unlinkSync(path.join(uploadsDir, file));
                    deletedFilesCount++;
                }
            });
            console.log(`Deleted ${deletedFilesCount} physical files (evidence and reports)`);
        }

        console.log('\nData cleared successfully! You can now start fresh.');
        process.exit(0);
    } catch (error) {
        console.error('Error clearing data:', error);
        process.exit(1);
    }
};

clearData();
