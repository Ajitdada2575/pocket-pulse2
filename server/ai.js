import {fallback} from './narration-fallback.js';

export const aiEnabled = () => Boolean(process.env.ANTHROPIC_API_KEY?.trim());

function validLine(value, words) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= words * 24 &&
    !/[\n\r]/.test(value) && value.trim().split(/\s+/).length <= words;
}

export async function narrate(events, team, hinglish) {
  const offline = () => ({source:'Offline narration', lines:events.map(event => fallback(event, team.id, hinglish))});
  if (!events.length || !aiEnabled()) return offline();
  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method:'POST', signal:AbortSignal.timeout(8000),
      headers:{'content-type':'application/json','x-api-key':process.env.ANTHROPIC_API_KEY,'anthropic-version':'2023-06-01'},
      body:JSON.stringify({
        model:process.env.AI_MODEL || 'claude-sonnet-5-5',
        max_tokens:Math.min(8192, 256 + 100 * events.length),
        system:'Write one cricket recap card for each event in order. Output only a JSON array of objects with ballIndex, headline (up to 8 words), narration (up to 22 words). Use only supplied facts and no invented details. Write from the favorite team fan perspective. Use we for their side and they for the opposition.',
        messages:[{role:'user',content:JSON.stringify({favoriteTeam:team, tone:hinglish?'Simple English with occasional light Hinglish':'Simple English',events:events.map(({ballIndex, team, innings, text, score, wickets, target, requiredRate}) => ({ballIndex, team, innings, text, score, wickets, target, requiredRate}))})}]
      })
    });
    if (!response.ok) return offline();
    const data = await response.json();
    const raw = data.content.filter(block => block.type === 'text').map(block => block.text).join('').trim();
    const lines = JSON.parse(raw.replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''));
    if (!Array.isArray(lines) || lines.length !== events.length || !lines.every((line, index) =>
      line?.ballIndex === events[index].ballIndex && validLine(line.headline,8) && validLine(line.narration,22))) return offline();
    return {source:'AI narration',lines:lines.map(({ballIndex,headline,narration}) => ({ballIndex,headline,narration}))};
  } catch {
    return offline();
  }
}
