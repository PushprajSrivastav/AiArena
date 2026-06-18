import mongoose from 'mongoose';

const chatSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    title: {
        type: String,
        required: false
    },
    prompt: {
        type: String,
        required: true
    },
    model_1: {
        name: String,
        response: String
    },
    model_2: {
        name: String,
        response: String
    },
    judge_recommendation: {
        type: mongoose.Schema.Types.Mixed
    }
}, {
    timestamps: true
});

const Chat = mongoose.model('Chat', chatSchema);
export default Chat;
