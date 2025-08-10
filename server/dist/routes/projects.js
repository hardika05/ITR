"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prisma_1 = require("../lib/prisma");
const auth_1 = require("../middleware/auth");
const zod_1 = require("zod");
const multer_1 = __importDefault(require("multer"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const router = (0, express_1.Router)();
const uploadDir = path_1.default.join(process.cwd(), 'uploads');
if (!fs_1.default.existsSync(uploadDir)) {
    fs_1.default.mkdirSync(uploadDir, { recursive: true });
}
const storage = multer_1.default.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => {
        const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
        const ext = path_1.default.extname(file.originalname);
        cb(null, `${unique}${ext}`);
    }
});
const upload = (0, multer_1.default)({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
    fileFilter: (_req, file, cb) => {
        // Accept common images, pdf, zip
        const allowed = [
            'image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp',
            'application/pdf', 'application/zip', 'application/x-zip-compressed'
        ];
        if (allowed.includes(file.mimetype))
            cb(null, true);
        else
            cb(new Error('Unsupported file type'));
    }
});
const projectSchema = zod_1.z.object({
    title: zod_1.z.string().min(1),
    description: zod_1.z.string().min(1),
    url: zod_1.z.string().url().optional(),
    tags: zod_1.z.array(zod_1.z.string()).optional()
});
router.get('/', auth_1.requireAuth, async (req, res) => {
    const projects = await prisma_1.prisma.project.findMany({
        where: { userId: req.userId },
        include: { assets: true },
        orderBy: { createdAt: 'desc' }
    });
    res.json(projects);
});
router.post('/', auth_1.requireAuth, upload.array('files', 10), async (req, res) => {
    try {
        const parsed = projectSchema.parse(JSON.parse(req.body?.metadata || '{}'));
        const project = await prisma_1.prisma.project.create({
            data: {
                userId: req.userId,
                title: parsed.title,
                description: parsed.description,
                url: parsed.url,
                tags: parsed.tags ? { set: parsed.tags } : undefined // stored as Json
            }
        });
        const files = req.files || [];
        if (files.length > 0) {
            await prisma_1.prisma.asset.createMany({
                data: files.map((f) => ({
                    projectId: project.id,
                    path: `/uploads/${path_1.default.basename(f.path)}`,
                    filename: f.originalname,
                    mimeType: f.mimetype,
                    sizeBytes: f.size
                }))
            });
        }
        const full = await prisma_1.prisma.project.findUnique({ where: { id: project.id }, include: { assets: true } });
        res.status(201).json(full);
    }
    catch (err) {
        if (err?.issues)
            return res.status(400).json({ error: 'Invalid input', details: err.issues });
        return res.status(400).json({ error: err?.message || 'Failed to create project' });
    }
});
router.put('/:id', auth_1.requireAuth, upload.array('files', 10), async (req, res) => {
    try {
        const id = req.params.id;
        const parsed = projectSchema.partial().parse(JSON.parse(req.body?.metadata || '{}'));
        const project = await prisma_1.prisma.project.findUnique({ where: { id } });
        if (!project || project.userId !== req.userId)
            return res.status(404).json({ error: 'Not found' });
        await prisma_1.prisma.project.update({
            where: { id },
            data: {
                title: parsed.title ?? undefined,
                description: parsed.description ?? undefined,
                url: parsed.url ?? undefined,
                tags: parsed.tags ? { set: parsed.tags } : undefined
            }
        });
        const files = req.files || [];
        if (files.length > 0) {
            await prisma_1.prisma.asset.createMany({
                data: files.map((f) => ({
                    projectId: id,
                    path: `/uploads/${path_1.default.basename(f.path)}`,
                    filename: f.originalname,
                    mimeType: f.mimetype,
                    sizeBytes: f.size
                }))
            });
        }
        const full = await prisma_1.prisma.project.findUnique({ where: { id }, include: { assets: true } });
        res.json(full);
    }
    catch (err) {
        if (err?.issues)
            return res.status(400).json({ error: 'Invalid input', details: err.issues });
        return res.status(400).json({ error: err?.message || 'Failed to update project' });
    }
});
router.delete('/:id', auth_1.requireAuth, async (req, res) => {
    const id = req.params.id;
    const project = await prisma_1.prisma.project.findUnique({ where: { id }, include: { assets: true } });
    if (!project || project.userId !== req.userId)
        return res.status(404).json({ error: 'Not found' });
    // attempt to remove asset files from disk (best-effort)
    for (const asset of project.assets) {
        const absolute = path_1.default.join(process.cwd(), asset.path.replace(/^\//, ''));
        fs_1.default.promises.unlink(absolute).catch(() => undefined);
    }
    await prisma_1.prisma.project.delete({ where: { id } });
    res.json({ success: true });
});
exports.default = router;
