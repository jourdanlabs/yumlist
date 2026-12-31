import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { rateLimit } from '../../shared/rateLimit.ts';

// Searches a public grocery product database by name so a family can add
// products to their pantry or shop list without a barcode.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const query = (body?.query || '').toString().trim().slice(0, 80);
    if (query.length < 2) {
      return Response.json({ error: 'Enter at least two characters' }, { status: 400 });
    }
    if (rateLimit(`products:${user.id}`, 20, 60_000)) {
      return Response.json({ error: 'Too many searches. Try again in a minute.' }, { status: 429 });
    }

    const url = new URL('https://world.openfoodfacts.org/cgi/search.pl');
    url.searchParams.set('search_terms', query);
    url.searchParams.set('search_simple', '1');
    url.searchParams.set('action', 'process');
    url.searchParams.set('json', '1');
    url.searchParams.set('page_size', '24');
    url.searchParams.set(
      'fields',
      'code,product_name,generic_name,brands,categories_tags,image_front_small_url,image_small_url'
    );

    const resp = await fetch(url.toString(), {
      headers: {
        'User-Agent': 'YumList/1.0 (web app)',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(12000),
    });
    if (!resp.ok) return Response.json({ error: 'Search service unavailable' }, { status: 502 });

    const data = await resp.json();
    const seen = new Set();
    const products = (data.products || [])
      .map((p) => {
        const tags = Array.isArray(p.categories_tags) ? p.categories_tags : [];
        const category = tags.length
          ? String(tags[tags.length - 1]).replace(/^[a-z]{2}:/, '').replace(/-/g, ' ')
          : '';
        return {
          name: (p.product_name || p.generic_name || '').toString().trim(),
          brand: (p.brands || '').toString().split(',')[0].trim(),
          barcode: (p.code || '').toString().trim(),
          category: category.charAt(0).toUpperCase() + category.slice(1),
          image_url: p.image_front_small_url || p.image_small_url || '',
        };
      })
      .filter((p) => {
        if (p.name.length < 2) return false;
        const key = `${p.name.toLowerCase()}|${p.brand.toLowerCase()}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 20);

    return Response.json({ products });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}