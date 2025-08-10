"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const openai_1 = __importDefault(require("openai"));
const zod_1 = require("zod");
const router = (0, express_1.Router)();
const bodySchema = zod_1.z.object({
    text: zod_1.z.string().min(1),
    tone: zod_1.z.enum(['professional', 'casual', 'enthusiastic', 'concise']).optional()
});
router.post('/enhance', auth_1.requireAuth, async (req, res) => {
    try {
        const { text, tone } = bodySchema.parse(req.body);
        const apiKey = process.env.OPENAI_API_KEY;
        if (!apiKey)
            return res.status(500).json({ error: 'OPENAI_API_KEY not set' });
        const client = new openai_1.default({ apiKey });
        const system = `You enhance portfolio project descriptions. Keep the user's intent, fix grammar, improve clarity, and suggest impactful phrasing. Tone: ${tone || 'professional'}. Return only the improved text.`;
        const completion = await client.chat.completions.create({
            model: 'gpt-4o-mini',
            messages: [
                { role: 'system', content: system },
                { role: 'user', content: text }
            ],
            temperature: 0.7,
            max_tokens: 300
        });
        const improved = completion.choices[0]?.message?.content?.trim() || '';
        res.json({ improved });
    }
    catch (err) {
        if (err?.issues)
            return res.status(400).json({ error: 'Invalid input', details: err.issues });
        return res.status(500).json({ error: 'AI enhancement failed' });
    }
});
exports.default = router;
