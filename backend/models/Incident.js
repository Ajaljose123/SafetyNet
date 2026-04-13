const mongoose = require('mongoose');

const incidentSchema = new mongoose.Schema({
    reporter: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    type: {
        type: String,
        required: [true, 'Please add an incident type'],
        enum: ['Theft', 'Assault', 'Accident', 'Fire', 'Medical', 'Food', 'Other']
    },
    targetDepartment: {
        type: String,
        enum: ['Police', 'Fire Station', 'Medical', 'Food', 'Social Worker', 'General'],
        default: 'General'
    },
    description: {
        type: String,
        required: [true, 'Please add a description']
    },
    location: {
        lat: {
            type: Number,
            required: true
        },
        lng: {
            type: Number,
            required: true
        }
    },
    locationName: {
        type: String,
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
    status: {
        type: String,
        enum: ['Reported', 'Assigned', 'In Progress', 'Visit Place', 'Report Submitted', 'Resolved', 'Revoked'],
        default: 'Reported'
    },
    // Final resolution report
    finalResolutionReport: {
        summary: {
            type: String,
            default: ''
        },
        actionsTaken: {
            type: String,
            default: ''
        },
        outcome: {
            type: String,
            default: ''
        },
        submittedAt: {
            type: Date,
            default: null
        },
        submittedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            default: null
        }
    },
    evidence: {
        type: String, // Path to the uploaded file
        default: null
    },
    assignedAuthority: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
    },
    // Workflow tracking fields
    visitLocation: {
        lat: {
            type: Number,
            default: null
        },
        lng: {
            type: Number,
            default: null
        },
        visitedAt: {
            type: Date,
            default: null
        }
    },
    authorityReport: {
        summary: {
            type: String,
            default: ''
        },
        description: {
            type: String,
            default: ''
        },
        document: {
            type: String, // Path to the uploaded report document
            default: null
        },
        submittedAt: {
            type: Date,
            default: null
        }
    },
    // Track additional authorities called for assistance
    calledAuthorities: [{
        authority: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        calledAt: {
            type: Date,
            default: Date.now
        },
        notes: {
            type: String,
            default: ''
        },
        status: {
            type: String,
            enum: ['pending', 'accepted', 'rejected'],
            default: 'pending'
        },
        rejectionReason: {
            type: String,
            default: ''
        },
        // GPS location when assistance was accepted
        assistanceLocation: {
            lat: {
                type: Number,
                default: null
            },
            lng: {
                type: Number,
                default: null
            },
            sharedAt: {
                type: Date,
                default: null
            }
        }
    }],
    // Rejection/Revocation tracking
    rejectionReason: {
        type: String,
        default: ''
    },
    rejectedAt: {
        type: Date,
        default: null
    },
    rejectedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
    },
    revocationReason: {
        type: String,
        default: ''
    },
    revokedAt: {
        type: Date,
        default: null
    },
    // Track authority's GPS location at visit
    authorityVisitLocation: {
        lat: {
            type: Number,
            default: null
        },
        lng: {
            type: Number,
            default: null
        },
        verifiedAt: {
            type: Date,
            default: null
        }
    },
    // Assistance reports from called authorities
    assistanceReports: [{
        authority: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        summary: {
            type: String,
            required: true
        },
        document: {
            type: String,
            default: null
        },
        submittedAt: {
            type: Date,
            default: Date.now
        }
    }],
    // Emergency alert tracking
    isEmergency: {
        type: Boolean,
        default: false
    },
    emergencyAlertId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Alert',
        default: null
    },
    // Authority rating by admin (after resolution)
    authorityRating: {
        rating: {
            type: Number,
            min: 1,
            max: 5,
            default: null
        },
        ratedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            default: null
        },
        ratedAt: {
            type: Date,
            default: null
        },
        comment: {
            type: String,
            default: ''
        }
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('Incident', incidentSchema);
