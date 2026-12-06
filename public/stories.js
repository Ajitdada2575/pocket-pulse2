const $ = id => document.getElementById(id);

export function add(parent, tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  parent.append(element);
  return element;
}

export function ballLabel(event) {
  return `${event.over}.${event.ball}${event.extras ? ' wd' : ''}`;
}

export function matchState(event, teams, finished) {
  if (!event) return 'First ball pending';
  if (finished) {
    if (event.score >= event.target) return `${teams.find(team => team.id === event.team).short} win by ${10-event.wickets} wickets`;
    return event.score === event.target-1 ? 'Match tied' : `${teams[0].short} win by ${event.target-1-event.score} runs`;
  }
  if (event.target === null) return event.legalBalls === 120 ? 'Innings break' : 'First innings';
  return `Need ${event.target-event.score} off ${120-event.legalBalls} • RRR ${event.requiredRate?.toFixed(2) ?? '—'}`;
}

export function renderBalls(parent, events) {
  parent.replaceChildren();
  for (const event of events.slice(-6)) {
    const symbol = event.wicket ? 'W' : event.extras ? 'Wd' : event.runs === 0 ? '•' : String(event.runs);
    const node = add(parent,'span',symbol,'ball'+(event.wicket || event.runs >= 4 ? ' hot' : ''));
    node.setAttribute('aria-label',event.text);
  }
}

export function createStories({teams, onJoin, onClose}) {
  const dialog = $('stories');
  const body = $('story-body');
  let cards = [], source, position = 0, snapshot, timer, auto = false, start;
  const setAuto = value => {
    auto = value;
    $('auto').textContent = auto ? 'Auto on' : 'Auto off';
    $('auto').setAttribute('aria-pressed',String(auto));
  };
  const move = offset => {
    if (snapshot && position + offset >= 0 && position + offset <= cards.length) {
      position += offset;
      render();
    }
  };
  function render() {
    clearTimeout(timer);
    body.replaceChildren();
    $('progress').replaceChildren();
    const card = cards[position];
    if ($('story-count').hidden) $('story-count').hidden = false;
    $('story-count').textContent = `${position+1} / ${cards.length+1} • CATCH-UP`;
    for (let index=0;index<=cards.length;index++) {
      add($('progress'),'i',undefined,index < position ? 'done' : index === position ? 'current' : '');
    }
    $('story-nav').hidden = false;
    $('auto').hidden = false;
    $('prev').disabled = position === 0;
    $('next').disabled = !card;
    const event = card ?? snapshot.event;
    if (card) {
      add(body,'span',`Innings ${card.innings} · Ball ${ballLabel(card)}`,'eyebrow');
      add(body,'h2',card.headline).id = 'story-title';
      add(body,'p',card.narration);
      const detail = add(body,'div',undefined,'story-detail');
      const meter = add(detail,'meter');
      meter.max = 100;
      meter.value = card.significance;
      meter.setAttribute('aria-label','Moment significance');
      add(detail,'span',`${card.significance}/100 significance`,'eyebrow');
      add(detail,'span',source,'tag');
    } else {
      add(body,'span','MATCH STATUS','eyebrow');
      add(body,'h2','You’re caught up').id = 'story-title';
      if (!cards.length) add(body,'p','No new deliveries since your last recap.');
    }
    const score = add(body,'div',undefined,'score story-score');
    const team = teams.find(entry => entry.id === event?.team);
    const tally = add(score,'div');
    if (team) add(tally,'span',team.short,'eyebrow');
    add(tally,'strong',event ? `${event.score}/${event.wickets}` : '0/0');
    add(score,'span',matchState(event,teams,Boolean(!card && snapshot.finished)),'score-meta');
    if (!card) {
      const balls = add(body,'div',undefined,'balls');
      balls.setAttribute('aria-label','Last six deliveries');
      renderBalls(balls,snapshot.lastSix);
      const join = add(body,'button','Join live →','primary');
      join.addEventListener('click',() => {
        onJoin(snapshot.index,snapshot.direct);
        dialog.close();
      });
    } else if (auto) timer = setTimeout(() => move(1),20000);
  }
  $('auto').onclick = () => {setAuto(!auto);render();};
  $('prev').onclick = () => move(-1);
  $('next').onclick = () => move(1);
  $('story-close').onclick = () => dialog.close();
  dialog.addEventListener('close',() => {
    clearTimeout(timer);
    snapshot = null;
    onClose();
  });
  dialog.addEventListener('keydown',event => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      move(event.key === 'ArrowRight' ? 1 : -1);
    }
  });
  body.addEventListener('pointerdown',event => {start = {x:event.clientX,y:event.clientY};});
  body.addEventListener('pointerup',event => {
    if (!start || event.target.closest('button') || !snapshot) return;
    const vertical = event.clientY-start.y;
    const horizontal = event.clientX-start.x;
    if (vertical < -35) move(1);
    else if (Math.abs(horizontal) < 15 && Math.abs(vertical) < 15 && !window.getSelection()?.toString()) {
      const rect = body.getBoundingClientRect();
      move(event.clientX > rect.left + rect.width/2 ? 1 : -1);
    }
    start = null;
  });
  return {
    loading() {
      setAuto(false);
      snapshot = null;
      $('progress').replaceChildren();
      $('story-nav').hidden = $('auto').hidden = $('story-count').hidden = true;
      body.replaceChildren();
      add(body,'h2','Building your recap').id = 'story-title';
      add(body,'div',undefined,'skeleton');
      dialog.showModal();
    },
    show(result, state) {
      if (!dialog.open) return;
      ({cards,source} = result);
      snapshot = state;
      position = 0;
      render();
    }
  };
}
