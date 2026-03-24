require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const connectDB = require('./config/db');

const dummyAuthorities = [
    // Police Department
    {
        name: 'SI Rajesh Kumar',
        email: 'police.ernakulam@safetynet.com',
        password: '123456',
        role: 'authority',
        isVerified: true,
        phoneNumber: '9876543210',
        department: 'Police',
        district: 'Ernakulam',
        place: 'Kochi',
        location: { lat: 9.9312, lng: 76.2673 }
    },
    {
        name: 'SI Anitha Menon',
        email: 'police.kollam@safetynet.com',
        password: '123456',
        role: 'authority',
        isVerified: true,
        phoneNumber: '9876543214',
        department: 'Police',
        district: 'Kollam',
        place: 'Kollam City',
        location: { lat: 8.8932, lng: 76.6141 }
    },
    {
        name: 'ASI Thomas Varghese',
        email: 'police.kottayam.central@safetynet.com',
        password: '123456',
        role: 'authority',
        isVerified: true,
        phoneNumber: '9876543220',
        department: 'Police',
        district: 'Kottayam',
        place: 'Kottayam Central',
        location: { lat: 9.5947, lng: 76.4856 }
    },
    {
        name: 'SI Priya Nair',
        email: 'police.changanassery@safetynet.com',
        password: '123456',
        role: 'authority',
        isVerified: true,
        phoneNumber: '9876543223',
        department: 'Police',
        district: 'Kottayam',
        place: 'Changanassery',
        location: { lat: 9.4420, lng: 76.5360 }
    },
    {
        name: 'ASI Ramesh Pillai',
        email: 'police.palakkad@safetynet.com',
        password: '123456',
        role: 'authority',
        isVerified: true,
        phoneNumber: '9876543217',
        department: 'Police',
        district: 'Palakkad',
        place: 'Palakkad City',
        location: { lat: 10.7867, lng: 76.6548 }
    },
    
    // Fire Station Department
    {
        name: 'Officer Suresh Babu',
        email: 'fire.thrissur@safetynet.com',
        password: '123456',
        role: 'authority',
        isVerified: true,
        phoneNumber: '9876543211',
        department: 'Fire Station',
        district: 'Thrissur',
        place: 'Thrissur City',
        location: { lat: 10.5276, lng: 76.2144 }
    },
    {
        name: 'Officer Geetha Sharma',
        email: 'fire.alappuzha@safetynet.com',
        password: '123456',
        role: 'authority',
        isVerified: true,
        phoneNumber: '9876543215',
        department: 'Fire Station',
        district: 'Alappuzha',
        place: 'Alappuzha City',
        location: { lat: 9.4981, lng: 76.3388 }
    },
    {
        name: 'Officer Manoj Kumar',
        email: 'fire.kottayam@safetynet.com',
        password: '123456',
        role: 'authority',
        isVerified: true,
        phoneNumber: '9876543221',
        department: 'Fire Station',
        district: 'Kottayam',
        place: 'Kottayam Fire Station',
        location: { lat: 9.5965, lng: 76.5285 }
    },
    {
        name: 'Officer Vinod Reddy',
        email: 'fire.kannur@safetynet.com',
        password: '123456',
        role: 'authority',
        isVerified: true,
        phoneNumber: '9876543219',
        department: 'Fire Station',
        district: 'Kannur',
        place: 'Kannur City',
        location: { lat: 11.8745, lng: 75.3704 }
    },
    
    // Medical Department
    {
        name: 'Dr. Lakshmi Nambiar',
        email: 'medical.kozhikode@safetynet.com',
        password: '123456',
        role: 'authority',
        isVerified: true,
        phoneNumber: '9876543212',
        department: 'Medical',
        district: 'Kozhikode',
        place: 'Kozhikode City',
        location: { lat: 11.2588, lng: 75.7804 }
    },
    {
        name: 'Dr. Ravi Shankar',
        email: 'medical.kottayam@safetynet.com',
        password: '123456',
        role: 'authority',
        isVerified: true,
        phoneNumber: '9876543216',
        department: 'Medical',
        district: 'Kottayam',
        place: 'Kottayam City',
        location: { lat: 9.5916, lng: 76.5222 }
    },
    {
        name: 'Dr. Meera Das',
        email: 'medical.changanassery@safetynet.com',
        password: '123456',
        role: 'authority',
        isVerified: true,
        phoneNumber: '9876543224',
        department: 'Medical',
        district: 'Kottayam',
        place: 'Changanassery Hospital',
        location: { lat: 9.4450, lng: 76.5420 }
    },
    
    // Social Worker Department
    {
        name: 'Worker Savithri Krishnan',
        email: 'social.tvm@safetynet.com',
        password: '123456',
        role: 'authority',
        isVerified: true,
        phoneNumber: '9876543213',
        department: 'Social Worker',
        district: 'Thiruvananthapuram',
        place: 'Trivandrum',
        location: { lat: 8.5241, lng: 76.9366 }
    },
    {
        name: 'Worker Haridas Nair',
        email: 'social.kottayam@safetynet.com',
        password: '123456',
        role: 'authority',
        isVerified: true,
        phoneNumber: '9876543222',
        department: 'Social Worker',
        district: 'Kottayam',
        place: 'Kottayam Social Office',
        location: { lat: 9.5885, lng: 76.5120 }
    },
    {
        name: 'Worker Beena Joseph',
        email: 'social.malappuram@safetynet.com',
        password: '123456',
        role: 'authority',
        isVerified: true,
        phoneNumber: '9876543218',
        department: 'Social Worker',
        district: 'Malappuram',
        place: 'Malappuram City',
        location: { lat: 11.0509, lng: 76.0711 }
    }
];

const seedAuthorities = async () => {
    try {
        await connectDB();
        console.log('Connected to database');

        // Delete existing dummy authorities
        const emails = dummyAuthorities.map(a => a.email);
        await User.deleteMany({ email: { $in: emails } });
        console.log('Cleared existing dummy authorities');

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
