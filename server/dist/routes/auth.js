"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prisma_1 = require("../lib/prisma");
const bcrypt_1 = __importDefault(require("bcrypt"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const zod_1 = require("zod");
const router = (0, express_1.Router)();
const registerSchema = zod_1.z.object({
    name: zod_1.z.string().min(1).optional(),
    email: zod_1.z.string().email(),
    password: zod_1.z.string().min(6)
});
router.post('/register', async (req, res) => {
    try {
        const data = registerSchema.parse(req.body);
        const existing = await prisma_1.prisma.user.findUnique({ where: { email: data.email } });
        if (existing) {
            return res.status(400).json({ error: 'Email already registered' });
        }
        const passwordHash = await bcrypt_1.default.hash(data.password, 10);
        const user = await prisma_1.prisma.user.create({
            data: { email: data.email, passwordHash, name: data.name }
        });
        const token = signToken(user.id);
        return res.json({ token, user: { id: user.id, email: user.email, name: user.name } });
    }
    catch (err) {
        if (err?.issues) {
            return res.status(400).json({ error: 'Invalid input', details: err.issues });
        }
        return res.status(500).json({ error: 'Server error' });
    }
});
const loginSchema = zod_1.z.object({
    email: zod_1.z.string().email(),
    password: zod_1.z.string().min(6)
});
router.post('/login', async (req, res) => {
    try {
        const data = loginSchema.parse(req.body);
        const user = await prisma_1.prisma.user.findUnique({ where: { email: data.email } });
        if (!user) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        const ok = await bcrypt_1.default.compare(data.password, user.passwordHash);
        if (!ok) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        const token = signToken(user.id);
        return res.json({ token, user: { id: user.id, email: user.email, name: user.name } });
    }
    catch (err) {
        if (err?.issues) {
            return res.status(400).json({ error: 'Invalid input', details: err.issues });
        }
        return res.status(500).json({ error: 'Server error' });
    }
});
function signToken(userId) {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        throw new Error('JWT_SECRET not set');
    }
    return jsonwebtoken_1.default.sign({ userId }, secret, { expiresIn: '7d' });
}
exports.default = router;
