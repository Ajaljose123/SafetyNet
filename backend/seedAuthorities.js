require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const connectDB = require('./config/db');

const cities = [
    // Thiruvananthapuram
    { name: 'Trivandrum', district: 'Thiruvananthapuram', lat: 8.5241, lng: 76.9366 },
    { name: 'Neyyattinkara', district: 'Thiruvananthapuram', lat: 8.4005, lng: 77.0850 },
    // Kollam
    { name: 'Kollam City', district: 'Kollam', lat: 8.8932, lng: 76.6141 },
    { name: 'Kottarakkara', district: 'Kollam', lat: 9.0016, lng: 76.7797 },
    // Pathanamthitta
    { name: 'Thiruvalla', district: 'Pathanamthitta', lat: 9.3834, lng: 76.5741 },
    { name: 'Pathanamthitta Town', district: 'Pathanamthitta', lat: 9.2648, lng: 76.7870 },
    // Alappuzha
    { name: 'Alappuzha City', district: 'Alappuzha', lat: 9.4981, lng: 76.3388 },
    { name: 'Chengannur', district: 'Alappuzha', lat: 9.3183, lng: 76.6141 },
    // Kottayam
    { name: 'Kottayam City', district: 'Kottayam', lat: 9.5916, lng: 76.5222 },
    { name: 'Changanassery', district: 'Kottayam', lat: 9.4450, lng: 76.5420 },
    { name: 'Pala', district: 'Kottayam', lat: 9.7121, lng: 76.6830 },
    // Idukki
    { name: 'Thodupuzha', district: 'Idukki', lat: 9.8959, lng: 76.7184 },
    { name: 'Munnar', district: 'Idukki', lat: 10.0892, lng: 77.0597 },
    // Ernakulam
    { name: 'Kochi', district: 'Ernakulam', lat: 9.9312, lng: 76.2673 },
    { name: 'Aluva', district: 'Ernakulam', lat: 10.1076, lng: 76.3456 },
    { name: 'Muvattupuzha', district: 'Ernakulam', lat: 9.9818, lng: 76.5801 },
    // Thrissur
    { name: 'Thrissur City', district: 'Thrissur', lat: 10.5276, lng: 76.2144 },
    { name: 'Chalakudy', district: 'Thrissur', lat: 10.3119, lng: 76.3323 },
    // Palakkad
    { name: 'Palakkad City', district: 'Palakkad', lat: 10.7867, lng: 76.6548 },
    { name: 'Ottapalam', district: 'Palakkad', lat: 10.7686, lng: 76.3828 },
    // Malappuram
    { name: 'Malappuram City', district: 'Malappuram', lat: 11.0733, lng: 76.0740 },
    { name: 'Manjeri', district: 'Malappuram', lat: 11.1205, lng: 76.1205 },
    // Kozhikode
    { name: 'Kozhikode City', district: 'Kozhikode', lat: 11.2588, lng: 75.7804 },
    { name: 'Vadakara', district: 'Kozhikode', lat: 11.5955, lng: 75.5901 },
    // Wayanad
    { name: 'Kalpetta', district: 'Wayanad', lat: 11.6103, lng: 76.0827 },
    { name: 'Mananthavady', district: 'Wayanad', lat: 11.8023, lng: 76.0028 },
    // Kannur
    { name: 'Kannur City', district: 'Kannur', lat: 11.8745, lng: 75.3704 },
    { name: 'Thalassery', district: 'Kannur', lat: 11.7481, lng: 75.4894 },
    // Kasaragod
    { name: 'Kasaragod Town', district: 'Kasaragod', lat: 12.4996, lng: 74.9869 },
    { name: 'Kanhangad', district: 'Kasaragod', lat: 12.3168, lng: 75.0935 }
];

const departments = ['Police', 'Fire Station', 'Food', 'Social Worker', 'Medical'];

const dummyAuthorities = [];
let phoneCounter = 9876500000;

const workerNames = ['Anjali', 'Rahul', 'Priya', 'Karthik', 'Sneha', 'Vishnu', 'Meera', 'Arjun', 'Kavya', 'Rohit', 'Divya', 'Akhil', 'Lakshmi', 'Sandeep'];

cities.forEach(city => {
    departments.forEach(dept => {
        let prefix = '';
        let emailPrefix = '';
        
        switch (dept) {
            case 'Police': prefix = 'Police Station -'; emailPrefix = 'police'; break;
            case 'Fire Station': prefix = 'Fire Station -'; emailPrefix = 'fire'; break;
            case 'Food': prefix = 'Food Department -'; emailPrefix = 'food'; break;
            case 'Social Worker': prefix = 'Social Worker -'; emailPrefix = 'social'; break;
            case 'Medical': prefix = 'Medical Center -'; emailPrefix = 'medical'; break;
        }

        // Format the email strictly replacing spaces to ensure valid emails
        const emailCity = city.name.toLowerCase().replace(/\s+/g, '');

        let count = 1;
        if (city.name === 'Pala' && dept === 'Social Worker') {
            count = 4;
        }

        for (let i = 0; i < count; i++) {
            let authorityName = `${prefix} ${city.name}`;
            let currentEmailPrefix = emailPrefix;
            
            if (dept === 'Social Worker') {
                const randomName = workerNames[Math.floor(Math.random() * workerNames.length)];
                authorityName = `Worker ${randomName} - ${city.name}`;
                if (i > 0) {
                    currentEmailPrefix = `${emailPrefix}${i + 1}`;
                }
            }

            dummyAuthorities.push({
                name: authorityName,
                email: `${currentEmailPrefix}.${emailCity}@safetynet.com`,
                password: '123456',
                role: 'authority',
                isVerified: true,
                phoneNumber: (phoneCounter++).toString(),
                department: dept,
                district: city.district,
                place: city.name,
                location: { lat: city.lat, lng: city.lng }
            });
        }
    });
});

const seedAuthorities = async () => {
    try {
        await connectDB();
        console.log('Connected to database');

        // Delete ALL existing authorities to start fresh
        await User.deleteMany({ role: 'authority' });
        console.log('Cleared all existing authorities');

        // Create new authorities
        for (const authority of dummyAuthorities) {
            const newAuthority = new User(authority);
            await newAuthority.save();
            console.log(`Created: ${authority.name} (${authority.email})`);
        }

        console.log('\nAll dummy authorities created successfully!');
        console.log('Password for all accounts: 123456');
        process.exit(0);
    } catch (error) {
        console.error('Error seeding authorities:', error);
        process.exit(1);
    }
};

seedAuthorities();
