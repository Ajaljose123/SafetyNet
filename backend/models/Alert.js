const mongoose = require('mongoose');

const alertSchema = new mongoose.Schema({
    sender: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    type: {
        type: String,
        required: [true, 'Please provide an alert type'],
        enum: ['Active Shooter', 'Natural Disaster', 'Severe Weather', 'Immediate Threat']
    },
    description: {
        type: String,
        required: true
    },
    location: {
        lat: { type: Number, required: true },
        lng: { type: Number, required: true }
    },
    status: {
        type: String,
        enum: ['Active', 'Resolved'],
        default: 'Active'
    },
    assignedAuthorities: [{
        authority: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        },
        department: {
            type: String,
            required: true
        },
        assignedAt: {
            type: Date,
            default: Date.now
        },
        accepted: {
            type: Boolean,
            default: false
        },
        acceptedAt: {
            type: Date,
            default: null
        },
        responseDeadline: {
            type: Date,
            required: true
        }
    }]
}, {
    timestamps: true
});

module.exports = mongoose.model('Alert', alertSchema);
