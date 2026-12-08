import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';
import { rateLimit } from '../../shared/rateLimit.ts';
import { isAppFileUrl } from '../../shared/fileSource.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    // Each read spends AI credits, so cap it at 10 per person every 10 minutes.
    if (rateLimit(`extract:${user.id}`, 10, 10 * 60 * 1000)) {
      return Response.json({ error: 'Too many imports. Please try again shortly.' }, { status: 429 });
    }

    const body = await req.json().catch(() => ({}));
    const fileUrl = body.file_url;
    if (!fileUrl) return Response.json({ error: 'file_url is required' }, { status: 400 });
    if (!isAppFileUrl(fileUrl)) {
      return Response.json({ error: 'That file is not supported.' }, { status: 400 });
    }

    const res = await base44.asServiceRole.integrations.Core.ExtractDataFromUploadedFile({
      file_url: fileUrl,
      json_schema: {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                brand: { type: 'string' },
                barcode: { type: 'string' },
                category: { type: 'string' },
                quantity: { type: 'number' },
                unit: { type: 'string' },
                expiration_date: { type: 'string' },
              },
              required: ['name'],
            },
          },
        },
        required: ['items'],
      },
    });

    return Response.json(res);
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}