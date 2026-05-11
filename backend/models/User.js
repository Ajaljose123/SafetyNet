const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please add a name']
  },
  email: {
    type: String,
    required: [true, 'Please add an email'],
    unique: true,
    match: [
      /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
      'Please add a valid email'
    ]
  },
  password: {
    type: String,
    required: [true, 'Please add a password'],
    minlength: 6,
    select: false
  },
  role: {
    type: String,
    enum: ['citizen', 'authority', 'admin'],
    default: 'citizen'
  },
  phoneNumber: {
    type: String,
    default: ''
  },
  idCardDocument: {
    type: String,
    default: ''
  },
  isVerified: {
    type: Boolean,
    default: false
  },
  department: {
    type: String,
    enum: ['', 'Police', 'Fire Station', 'Food', 'Social Worker', 'Medical'],
    default: ''
  },
  district: {
    type: String,
    default: ''
  },
  place: {
    type: String,
    default: ''
  },
  location: {
    lat: {
      type: Number,
      default: null
    },
    lng: {
      type: Number,
      default: null
    }
  },
  rejectionReason: {
    type: String,
    default: ''
  },
  rejectedAt: {
    type: Date,
    default: null
  },
  // Authority rating tracking
  averageRating: {
    type: Number,
    default: 0,
    min: 0,
    max: 5
  },
  totalRatings: {
    type: Number,
    default: 0
  },
  ratingCount: {
    type: Number,
    default: 0
  },
  assignedDepartment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  availabilityStatus: {
    type: String,
    enum: ['Available', 'Busy', 'Offline'],
    default: 'Available'
  },
  emergencyResolutionsCount: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

// Automatically update name for Sub Authorities
userSchema.pre('save', async function () {
  if (this.assignedDepartment && this.email && this.email.toLowerCase().endsWith('@safetynet.com')) {
    this.name = this.email.toLowerCase().split('@safetynet.com')[0];
  }
});

// Encrypt password using bcrypt
userSchema.pre('save', async function () {
  if (!this.isModified('password')) {
    return;
  }

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Match user entered password to hashed password in database
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
