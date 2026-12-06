// Shared with the service worker's offline app shell.
export function fallback(event, team, hinglish = false) {
  const ours = event.team === team;
  const headline = event.target !== null && event.score >= event.target ? 'Chase sealed' :
    event.wicket ? (ours ? 'We lose a wicket' : 'We strike') :
    event.milestone ? `${event.milestone} up for ${event.batter}` :
    event.runs === 6 ? (ours ? 'We clear the rope' : 'They clear the rope') : event.runs === 4 ? (ours ? 'We find the boundary' : 'They find the boundary') : 'Run by run';
  const tone = event.wicket ? (!ours && hinglish ? 'Kya wicket!' : '') :
    event.runs >= 4 && ours && hinglish ? 'Kya shot!' : '';
  const narration = [tone, event.text, event.target !== null && event.score >= event.target ?
    (ours ? 'We win.' : 'They win.') : ''].filter(Boolean).join(' ');
  return {ballIndex:event.ballIndex, headline, narration};
}

export function selectMoments(events, from, to, minutes, direct = false) {
  const range = events.slice(from + 1, to + 1);
  const limit = Math.max(1, Math.floor(minutes * 60 / 20));
  if (direct) return range;
  const ranked = range.sort((a,b) => b.significance - a.significance || b.ballIndex - a.ballIndex);
  const highlights = ranked.filter(event => event.significance >= 30);
  return (highlights.length ? highlights : ranked.slice(0, 1)).slice(0, limit).sort((a,b) => a.ballIndex - b.ballIndex);
}
