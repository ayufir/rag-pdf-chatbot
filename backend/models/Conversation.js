const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema({
    role: {
        type: String,
        enum: ["user", "assistant"],
        required: true
    },

    content: {
        type: String,
        required: true
    },

    sources: {
        type: Array,
        default: []
    },

    timestamp: {
        type: Date,
        default: Date.now
    }
});

const conversationSchema = new mongoose.Schema({
    title: {
        type: String,
        default: "New Chat"
    },

    messages: {
        type: [messageSchema],
        default: []
    }
}, {
    timestamps: true
});

module.exports = mongoose.model(
    "Conversation",
    conversationSchema
);
