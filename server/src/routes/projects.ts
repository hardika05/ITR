import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, AuthenticatedRequest } from '../middleware/auth';
import { z } from 'zod';
import multer from 'multer';
import path from 'path';
import fs from 'fs';

const router = Router();

const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname);
    cb(null, `${unique}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (_req, file, cb) => {
    // Accept common images, pdf, zip
    const allowed = [
      'image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp',
      'application/pdf', 'application/zip', 'application/x-zip-compressed'
    ];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Unsupported file type'));
  }
});

const projectSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  url: z.string().url().optional(),
  tags: z.array(z.string()).optional()
});

router.get('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  const projects = await prisma.project.findMany({
    where: { userId: req.userId! },
    include: { assets: true },
    orderBy: { createdAt: 'desc' }
  });
  res.json(projects);
});

router.post('/', requireAuth, upload.array('files', 10), async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = projectSchema.parse(JSON.parse((req.body?.metadata as string) || '{}'));

    const project = await prisma.project.create({
      data: {
        userId: req.userId!,
        title: parsed.title,
        description: parsed.description,
        url: parsed.url,
        tags: parsed.tags ? { set: parsed.tags } : undefined // stored as Json
      }
    });

    const files = (req.files as Express.Multer.File[]) || [];
    if (files.length > 0) {
      await prisma.asset.createMany({
        data: files.map((f) => ({
          projectId: project.id,
          path: `/uploads/${path.basename(f.path)}`,
          filename: f.originalname,
          mimeType: f.mimetype,
          sizeBytes: f.size
        }))
      });
    }

    const full = await prisma.project.findUnique({ where: { id: project.id }, include: { assets: true } });
    res.status(201).json(full);
  } catch (err: any) {
    if (err?.issues) return res.status(400).json({ error: 'Invalid input', details: err.issues });
    return res.status(400).json({ error: err?.message || 'Failed to create project' });
  }
});

router.put('/:id', requireAuth, upload.array('files', 10), async (req: AuthenticatedRequest, res) => {
  try {
    const id = req.params.id;
    const parsed = projectSchema.partial().parse(JSON.parse((req.body?.metadata as string) || '{}'));

    const project = await prisma.project.findUnique({ where: { id } });
    if (!project || project.userId !== req.userId) return res.status(404).json({ error: 'Not found' });

    await prisma.project.update({
      where: { id },
      data: {
        title: parsed.title ?? undefined,
        description: parsed.description ?? undefined,
        url: parsed.url ?? undefined,
        tags: parsed.tags ? { set: parsed.tags } : undefined
      }
    });

    const files = (req.files as Express.Multer.File[]) || [];
    if (files.length > 0) {
      await prisma.asset.createMany({
        data: files.map((f) => ({
          projectId: id,
          path: `/uploads/${path.basename(f.path)}`,
          filename: f.originalname,
          mimeType: f.mimetype,
          sizeBytes: f.size
        }))
      });
    }

    const full = await prisma.project.findUnique({ where: { id }, include: { assets: true } });
    res.json(full);
  } catch (err: any) {
    if (err?.issues) return res.status(400).json({ error: 'Invalid input', details: err.issues });
    return res.status(400).json({ error: err?.message || 'Failed to update project' });
  }
});

router.delete('/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const id = req.params.id;
  const project = await prisma.project.findUnique({ where: { id }, include: { assets: true } });
  if (!project || project.userId !== req.userId) return res.status(404).json({ error: 'Not found' });

  // attempt to remove asset files from disk (best-effort)
  for (const asset of project.assets) {
    const absolute = path.join(process.cwd(), asset.path.replace(/^\//, ''));
    fs.promises.unlink(absolute).catch(() => undefined);
  }

  await prisma.project.delete({ where: { id } });
  res.json({ success: true });
});

export default router;