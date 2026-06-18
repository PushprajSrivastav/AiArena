import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import useGraph from "./services/graph.ai.service.js";
import authRoutes from "./routes/auth.routes.js";
import { authenticate, type AuthRequest } from "./middleware/auth.middleware.js";
import Chat from "./models/chat.model.js";

const app = express();

app.use(express.json());

// Dynamic CORS for local dev and production
app.use(cors({
    origin: process.env.FRONTEND_URL || "*",
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Origin", "X-Requested-With", "Content-Type", "Accept", "Authorization"]
}));

// Connect to MongoDB
const mongoUri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/aiarena";
mongoose.connect(mongoUri)
    .then(() => console.log("Connected to MongoDB"))
    .catch((err) => console.error("MongoDB connection error:", err));

app.get("/health", (req, res) => {
    res.status(200).send("ok");
});

app.use("/auth", authRoutes);

app.post("/use-graph", authenticate, async (req: AuthRequest, res) => {
    try {
        const { message, model1 = 'mistral', model2 = 'cohere' } = req.body;
        if (!message) {
            return res.status(400).json({ error: "Message is required" });
        }
        
        const result = await useGraph(message, model1, model2);
        
        // Save to chat history
        if (req.userId) {
            const chat = new Chat({
                userId: req.userId,
                title: message,
                prompt: message,
                model_1: { name: model1, response: result.solution_1 },
                model_2: { name: model2, response: result.solution_2 },
                judge_recommendation: result.judge_recommendation
            });
            await chat.save();
        }

        res.status(200).json(result);
    } catch (error) {
        console.error("Error in /use-graph:", error);
        res.status(500).json({ error: String(error) });
    }
});

app.get("/chat/history", authenticate, async (req: AuthRequest, res) => {
    try {
        if (!req.userId) return res.status(401).json({ error: "Unauthorized" });
        
        const history = await Chat.find({ userId: req.userId }).sort({ createdAt: -1 });
        res.status(200).json(history);
    } catch (error) {
        console.error("Error fetching history:", error);
        res.status(500).json({ error: String(error) });
    }
});

app.put("/chat/history/:id", authenticate, async (req: AuthRequest, res) => {
    try {
        if (!req.userId) return res.status(401).json({ error: "Unauthorized" });
        
        const { id } = req.params;
        const { title } = req.body;
        
        if (!title) return res.status(400).json({ error: "Title is required" });

        const chat = await Chat.findOneAndUpdate(
            { _id: id, userId: req.userId },
            { title },
            { new: true }
        );

        if (!chat) return res.status(404).json({ error: "Chat not found" });

        res.status(200).json(chat);
    } catch (error) {
        console.error("Error updating history:", error);
        res.status(500).json({ error: String(error) });
    }
});

app.delete("/chat/history/:id", authenticate, async (req: AuthRequest, res) => {
    try {
        if (!req.userId) return res.status(401).json({ error: "Unauthorized" });
        
        const { id } = req.params;
        
        const chat = await Chat.findOneAndDelete({ _id: id, userId: req.userId });

        if (!chat) return res.status(404).json({ error: "Chat not found" });

        res.status(200).json({ message: "Chat deleted successfully" });
    } catch (error) {
        console.error("Error deleting history:", error);
        res.status(500).json({ error: String(error) });
    }
});

export default app;