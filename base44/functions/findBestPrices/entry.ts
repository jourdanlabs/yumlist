import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { rateLimit } from '../../shared/rateLimit.ts';

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    // Price lookups spend AI credits: at most 6 per person every 10 minutes.
    if (rateLimit(`prices:${user.id}`, 6, 10 * 60 * 1000)) {
      return Response.json({ error: 'Too many price lookups. Please try again in a few minutes.' }, { status: 429 });
    }

    const body = await req.json();
    const items = body?.items;
    const location = body?.location;

    if (!Array.isArray(items) || items.length === 0) {
      return Response.json({ error: 'No items provided' }, { status: 400 });
    }
    const lat = Number(location?.lat);
    const lng = Number(location?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      return Response.json({ error: 'Location is required' }, { status: 400 });
    }

    // Cap items and their names to keep the LLM prompt bounded
    const itemList = items.slice(0, 30).map((i) => {
      const name = String(i?.name || '').trim().slice(0, 80);
      const brand = String(i?.brand || '').trim().slice(0, 40);
      return brand ? `${brand} ${name}` : name;
    });

    const prompt = `A shopper is at latitude ${lat}, longitude ${lng}.
Search for current prices of the following grocery items at nearby local stores (Walmart, Target, Kroger, Aldi, Costco, Trader Joe's, local supermarkets, etc. within ~10 miles).

Shopping list:
${itemList.map((item, idx) => `${idx + 1}. ${item}`).join('\n')}

For each major store near this location, estimate the price of each item and the total cost for the full shopping list. Also note the approximate distance from the shopper's location if available. Identify which store has the lowest total cost for the full list.

Return ONLY the JSON matching the schema. Use realistic estimated prices in USD. If a store doesn't carry an item, set its price to null. Include 3-5 nearby stores.`;

    const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt,
      add_context_from_internet: true,
      model: 'gemini_3_flash',
      response_json_schema: {
        type: 'object',
        properties: {
          stores: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                distance_miles: { type: 'number' },
                total: { type: 'number' },
                items: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      name: { type: 'string' },
                      price: { type: ['number', 'null'] }
                    },
                    required: ['name', 'price']
                  }
                }
              },
              required: ['name', 'distance_miles', 'total', 'items']
            }
          },
          best_store: { type: 'string' },
          best_total: { type: 'number' },
          notes: { type: 'string' }
        },
        required: ['stores', 'best_store', 'best_total']
      }
    });

    return Response.json({ result });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}