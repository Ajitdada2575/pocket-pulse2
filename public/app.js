import {createHaptics,patterns,patternFor} from './haptics.js';
import {Player} from './player.js';
import {createStories,add,renderBalls,matchState,ballLabel} from './stories.js';
import {fallback,selectMoments} from './narration-fallback.js';

const $ = id => document.getElementById(id);
const phone = $('phone');
const form = $('setup-form');
const thresholds = {chill:80,normal:55,obsessed:30};
const haptics = createHaptics(phone,$('ring'),$('wave-path'),$('support'));
let match, player, stories, team, intensity, hinglish;
let checkpoint = -1, strikes = 0, boost = 0, pending = null, finished = false;
let resumeAfterStories = false, resumeAfterBudget = false, requestId = 0, speed = 5;

function recent(index) {
  const event = match.events[index];
  if (!event) return [];
  return match.events.slice(Math.max(0,index-5),index+1).filter(ball => ball.innings === event.innings);
}

function markBuzz(acknowledged) {
  if (!pending) return;
  clearTimeout(pending.timer);
  pending = null;
  $('dismiss').disabled = true;
  if (acknowledged) {
    strikes = 0;
    return;
  }
  strikes++;
  if (strikes === 3) {
    boost = Math.min(24,boost+8);
    strikes = 0;
    $('adaptive').textContent = 'Buzzing less, you seem busy.';
  }
}

function renderScore(event) {
  const batting = match.teams.find(entry => entry.id === event?.team) ?? match.teams[0];
  $('score-team').textContent = `${batting.name} · Innings ${event?.innings ?? 1}`;
  $('score').textContent = event ? `${event.score}/${event.wickets}` : '0/0';
  const balls = event?.legalBalls ?? 0;
  $('state').textContent = `${Math.floor(balls/6)}.${balls%6} ov · ${matchState(event,match.teams,finished)}`;
  renderBalls($('balls'),recent(event?.ballIndex ?? -1));
}

function addFeed(event, buzz = false) {
  const row = document.createElement('li');
  const button = add(row,'button',undefined,'feed-item'+(buzz ? ' buzzed' : ''));
  add(button,'small',`I${event.innings} · ${ballLabel(event)}`);
  add(button,'span',event.text);
  add(button,'b',buzz ? '!' : '→').setAttribute('aria-hidden','true');
  if (buzz) button.setAttribute('aria-label',`Buzz. ${event.text} Open moment recap`);
  button.onclick = () => openCatchup(1,event.ballIndex);
  $('feed').prepend(row);
  if ($('feed').children.length > 24) $('feed').lastElementChild.remove();
}

function onBall(event, last) {
  finished = last;
  renderScore(event);
  const notableSingle = event.runs === 1 && event.over === 19 && event.significance >= 65;
  const eligible = event.wicket || event.milestone || event.runs >= 4 || notableSingle;
  const canInterrupt = last || !pending || performance.now() >= pending.until;
  const visible = !$('stories').open && !$('legend').open && !$('budget').open;
  let buzz = false;
  if (visible && eligible && canInterrupt && (last || event.significance >= thresholds[intensity] + boost)) {
    markBuzz(false);
    buzz = last || event.significance >= thresholds[intensity] + boost;
  }
  addFeed(event,buzz);
  if (buzz) {
    const kind = patternFor(event,team);
    haptics.play(kind,event.significance);
    $('pulse-label').textContent = event.text;
    $('announce').textContent = event.text;
    pending = {
      until:performance.now()+patterns[kind].reduce((sum,ms) => sum+ms,0),
      timer:setTimeout(() => markBuzz(false),6500)
    };
    $('dismiss').disabled = false;
  }
  if (last) $('announce').textContent = matchState(event,match.teams,true);
}

async function openCatchup(minutes, directIndex) {
  const direct = Number.isInteger(directIndex);
  const index = player.index;
  const to = direct ? directIndex : index;
  const from = direct ? to-1 : checkpoint;
  const id = ++requestId;
  markBuzz(true);
  haptics.stop();
  resumeAfterStories = $('budget').open ? resumeAfterBudget : player.running;
  resumeAfterBudget = false;
  $('budget').close();
  player.pause();
  stories.loading();
  const state = {index,direct,event:match.events[index],finished,lastSix:recent(index)};
  let result;
  try {
    const response = await fetch('/api/catchup',{
      method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(9200),
      body:JSON.stringify({fromBallIndex:from,toBallIndex:to,minutes,favoriteTeam:team,hinglish,direct})
    });
    if (!response.ok) throw new Error('Recap unavailable');
    result = await response.json();
    if (!Array.isArray(result.cards)) throw new Error('Invalid recap');
  } catch {
    result = {source:'Offline narration',cards:selectMoments(match.events,from,to,minutes,direct)
      .map(event => ({...event,...fallback(event,team,hinglish)}))};
  }
  if (id === requestId) stories.show(result,state);
}

async function load() {
  $('retry').hidden = true;
  $('load-status').textContent = 'Loading match…';
  try {
    const response = await fetch('/data/match.json',{signal:AbortSignal.timeout(8000)});
    if (!response.ok) throw new Error('Match unavailable');
    match = await response.json();
    match.teams.forEach((entry,index) => {
      const label = add($('teams'),'label');
      const input = add(label,'input');
      Object.assign(input,{type:'radio',name:'team',value:entry.id,checked:index === 0});
      const card = add(label,'span',undefined,'team-card');
      add(card,'b',entry.short,'team-code');
      add(card,'span',entry.name,'team-name');
    });
    stories = createStories({
      teams:match.teams,
      onJoin(index,direct) {if (!direct) checkpoint = index;resumeAfterStories = true;},
      onClose() {requestId++;if (resumeAfterStories) player.start();}
    });
    $('load-status').textContent = '';
    $('start').disabled = $('quick-start').disabled = false;
  } catch {
    $('load-status').textContent = 'Couldn’t load the match. Check your connection and retry.';
    $('retry').hidden = false;
  }
}

form.onsubmit = event => {
  event.preventDefault();
  const values = new FormData(form);
  team = values.get('team');
  if (intensity !== values.get('intensity')) {
    strikes = boost = 0;
    $('adaptive').textContent = '';
  }
  intensity = values.get('intensity');
  hinglish = values.has('hinglish');
  haptics.unlock();
  $('setup').hidden = true;
  $('feel').hidden = false;
  const quick = event.submitter?.id === 'quick-start';
  const newMatch = quick || !player || finished;
  if (newMatch) {
    [checkpoint,strikes,boost,finished] = [-1,0,0,false];
    $('feed').replaceChildren();
    $('adaptive').textContent = '';
    haptics.reset();
    $('pulse-label').textContent = 'Waiting for a moment';
    player = new Player(match.events,onBall,running => {
      $('play').textContent = running ? 'Pause' : finished ? 'Finished' : 'Play';
      $('play').disabled = finished;
    });
    if (quick) {
      player.index = match.events.findIndex(ball => ball.innings === 2 && ball.over === 19)-1;
      checkpoint = match.events.findIndex(ball => ball.innings === 2 && ball.over === 17)-1;
      match.events.slice(checkpoint+1,player.index+1).forEach(ball => addFeed(ball));
      $('pulse-label').textContent = 'Final over coming up';
      setSpeed(5);
    }
    renderScore(match.events[player.index]);
  }
  player.setSpeed(speed);
  player.start(newMatch && !quick);
  $('back').focus();
};
$('retry').onclick = load;
const speedButtons = [...document.querySelectorAll('[data-speed]')];
function setSpeed(value) {
  speed = value;
  speedButtons.forEach(button => button.setAttribute('aria-pressed',String(Number(button.dataset.speed) === speed)));
  player.setSpeed(speed);
}
speedButtons.forEach(button => {button.onclick = () => setSpeed(Number(button.dataset.speed));});
$('play').onclick = () => player.running ? player.pause() : player.start();
$('dismiss').onclick = () => {haptics.stop();markBuzz(false);};
$('legend-open').onclick = $('setup-legend').onclick = () => {markBuzz(true);$('legend').showModal();};
$('legend').addEventListener('close',() => haptics.stop());
const labels = {single:'Single · quick tap',four:'Four · double tap',six:'Six · long rumble',
  wicket:'Their wicket · triple buzz','our wicket':'Our wicket · heavy buzz',milestone:'50 or 100 · rising pulse'};
for (const kind of Object.keys(patterns)) {
  const name = labels[kind];
  const button = add($('previews'),'button',name);
  button.onclick = () => {
    haptics.unlock();
    haptics.play(kind,75,{previewPath:$('preview-path'),previewRing:$('preview-ring')});
    $('preview-label').textContent = `${name} · ${patterns[kind].join(' / ')} ms`;
  };
}
$('back').onclick = () => {
  markBuzz(true);
  haptics.stop();
  resumeAfterBudget = player.running;
  player.pause();
  const unseen = player.index-checkpoint;
  $('recap-window').textContent = unseen === 0 ? 'No new deliveries. You can still check the current scoreboard.' :
    `${unseen} unreviewed ${unseen === 1 ? 'delivery' : 'deliveries'}. Pick how long you have to catch up.`;
  $('budget').showModal();
};
$('budget').addEventListener('close', () => {
  if (resumeAfterBudget) player.start();
  resumeAfterBudget = false;
});
document.querySelectorAll('[data-minutes]').forEach(button => {
  button.onclick = () => openCatchup(Number(button.dataset.minutes));
});
$('custom-open').onclick = () => {
  $('custom').hidden = false;
  $('custom').elements.minutes.focus();
};
$('custom').onsubmit = event => {
  event.preventDefault();
  openCatchup(Number(event.currentTarget.elements.minutes.value));
};
$('settings').onclick = () => {
  player.pause();
  markBuzz(true);
  haptics.stop();
  $('setup').hidden = false;
  $('feel').hidden = true;
  $('start').firstChild.textContent = finished ? 'Replay match ' : 'Resume match ';
  $('start').focus();
};
void load();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
