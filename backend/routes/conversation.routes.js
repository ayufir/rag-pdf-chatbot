const express = require("express");
const router = express.Router();

const Conversation = require("../models/Conversation");

// CREATE NEW CONVERSATION
router.post("/", async (req, res) => {
    try {
        const conversation = await Conversation.create({
            title: req.body.title || "New Chat",
            messages: []
        });

        res.status(201).json({
            success: true,
            conversation
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// GET ALL CONVERSATIONS
router.get("/", async (req, res) => {
    try {
        const conversations = await Conversation.find()
            .select("title createdAt updatedAt")
            .sort({ updatedAt: -1 });

        res.json({
            success: true,
            conversations
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// GET SINGLE CONVERSATION
router.get("/:id", async (req, res) => {
    try {
        const conversation = await Conversation.findById(req.params.id);

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found"
            });
        }

        res.json({
            success: true,
            conversation
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// ADD MESSAGE TO CONVERSATION
router.post("/:id/messages", async (req, res) => {
    try {
        const { role, content, sources } = req.body;

        if (!["user", "assistant"].includes(role) || !content?.trim()) {
            return res.status(400).json({
                success: false,
                message: "Valid role and content are required"
            });
        }

        const conversation = await Conversation.findById(req.params.id);

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found"
            });
        }

        conversation.messages.push({
            role,
            content,
            sources: sources || []
        });

        // Automatically generate title from first user message
        if (role === "user" && conversation.messages.filter(m => m.role === "user").length === 1) {
            conversation.title = content.trim().slice(0, 50);
        }

        await conversation.save();

        res.json({
            success: true,
            conversation
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// DELETE CONVERSATION
router.delete("/:id", async (req, res) => {
    try {
        const conversation = await Conversation.findByIdAndDelete(req.params.id);

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found"
            });
        }

        res.json({
            success: true,
            message: "Conversation deleted successfully"
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

module.exports = router;
