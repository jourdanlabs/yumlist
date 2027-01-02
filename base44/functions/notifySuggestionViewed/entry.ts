import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';
import { rateLimit } from '../../shared/rateLimit.ts';

// Tells the member who suggested a recipe when someone else opens it.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user || !user.family_id) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const suggestionId = typeof body.suggestion_id === 'string' ? body.suggestion_id : '';
    if (!suggestionId) return Response.json({ error: 'suggestion_id is required' }, { status: 400 });

    const suggestion = await base44.asServiceRole.entities.RecipeSuggestion
      .get(suggestionId)
      .catch(() => null);
    if (!suggestion || suggestion.family_id !== user.family_id) {
      return Response.json({ error: 'Suggestion not found' }, { status: 404 });
    }

    // Older suggestions stored only a name; fall back to a matching family member.
    let suggesterId = suggestion.suggested_by_id || '';
    if (!suggesterId && suggestion.suggested_by_name) {
      const members = await base44.asServiceRole.entities.User.filter({ family_id: user.family_id });
      const name = suggestion.suggested_by_name.trim().toLowerCase();
      suggesterId = members.find((m) => (m.full_name || '').trim().toLowerCase() === name)?.id || '';
    }
    if (!suggesterId || suggesterId === user.id) return Response.json({ skipped: true });

    // One notice per viewer per suggestion per day.
    if (rateLimit(`sugview:${suggestionId}:${user.id}`, 1, 24 * 60 * 60 * 1000)) {
      return Response.json({ skipped: true });
    }

    const suggester = await base44.asServiceRole.entities.User.get(suggesterId).catch(() => null);
    if (!suggester) return Response.json({ skipped: true });

    const viewer = user.full_name || user.email || 'A family member';
    const title = `${viewer} opened your recipe suggestion`;
    const content = `${viewer} just opened "${suggestion.recipe_title}" from your family suggestions.`;

    let pushed = false;
    try {
      await base44.asServiceRole.integrations.Core.SendPushNotification({
        user_id: suggesterId,
        title,
        content,
        action_url: '/recipes',
      });
      pushed = true;
    } catch (e) {
      // no phone push available
    }

    let emailed = false;
    if (suggester.email) {
      try {
        await base44.asServiceRole.integrations.Core.SendEmail({
          to: suggester.email,
          subject: title,
          body: content,
          category: 'transactional',
        });
        emailed = true;
      } catch (e) {
        // email is a fallback only
      }
    }

    return Response.json({ ok: true, pushed, emailed });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}