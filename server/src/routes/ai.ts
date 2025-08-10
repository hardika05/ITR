import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import OpenAI from 'openai';
import { z } from 'zod';

const router = Router();

const bodySchema = z.object({
  text: z.string().min(1),
  tone: z.enum(['professional', 'casual', 'enthusiastic', 'concise']).optional()
});

router.post('/enhance', requireAuth, async (req, res) => {
  try {
    const { text, tone } = bodySchema.parse(req.body);
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) return res.status(500).json({ error: 'OPENAI_API_KEY not set' });

    const client = new OpenAI({ apiKey });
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
  } catch (err: any) {
    if (err?.issues) return res.status(400).json({ error: 'Invalid input', details: err.issues });
    return res.status(500).json({ error: 'AI enhancement failed' });
  }
});

export default router;