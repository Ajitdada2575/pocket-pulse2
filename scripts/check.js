import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {significance} from '../server/scoring.js';
import {fallback,selectMoments} from '../server/narration-fallback.js';

const match = JSON.parse(readFileSync(new URL('../data/match.json',import.meta.url)));
const {events,teams} = match;
assert.equal(teams.length,2);
for (const [index,event] of events.entries()) {
  const prev = events[index-1];
  const same = prev?.innings === event.innings;
  assert.equal(event.ballIndex,index);
  assert.ok(event.innings === 1 || event.innings === 2);
  const team = teams[event.innings-1];
  assert.equal(event.team,team.id);
  assert.ok(team.players.includes(event.batter) && teams[2-event.innings].players.includes(event.bowler));
  assert.ok(Number.isInteger(event.over) && event.over >= 0 && event.over < 20);
  assert.ok(event.ball >= 1 && event.ball <= 6);
  assert.ok([0,1,2,3,4,6].includes(event.runs) && [0,1].includes(event.extras));
  assert.equal(event.score,(same ? prev.score : 0)+event.runs+event.extras);
  assert.equal(event.wickets,(same ? prev.wickets : 0)+Number(event.wicket));
  assert.equal(event.legalBalls,(same ? prev.legalBalls : 0)+Number(!event.extras));
  assert.equal(typeof event.wicket,'boolean');
  assert.equal(Boolean(event.wicketType),event.wicket);
  assert.equal(typeof event.text,'string');
  assert.ok(event.text.length > 0);
  event.significance = significance(event,prev);
  assert.ok(event.significance >= 0 && event.significance <= 100);
  for (const side of teams) {
    const line = fallback(event,side.id,true);
    assert.ok(line.headline.split(/\s+/).length <= 8);
    assert.ok(line.narration.split(/\s+/).length <= 22);
  }
}
for (const number of [1,2]) {
  const balls = events.filter(event => event.innings === number);
  assert.equal(balls.filter(event => !event.extras).length,120);
  assert.equal(balls.at(-1).legalBalls,120);
}
assert.ok(events.filter(event => event.milestone).length >= 3);
assert.ok(events.filter(event => event.wicket).length >= 6);
assert.ok(events.filter(event => event.runs === 4).length >= 10);
assert.ok(events.filter(event => event.runs === 6).length >= 5);
const target = events.findLast(event => event.innings === 1).score+1;
assert.ok(events.filter(event => event.innings === 2).every(event => event.target === target));
assert.ok(events.at(-2).score < target && events.at(-1).score >= target);
assert.equal(events.at(-1).significance,100);
const early = events.find(event => event.over === 0 && event.runs === 1);
const late = events.findLast(event => event.innings === 2 && event.over === 19 && event.runs === 1);
assert.ok(early.significance < 30 && late.significance >= 65);
const recap = selectMoments(events,-1,events.length-1,2);
assert.equal(recap.length,6);
assert.ok(recap.every((ball,index) => !index || ball.ballIndex > recap[index-1].ballIndex));
console.log(`Validated ${events.length} deliveries, match totals, narration limits, scoring and catch-up ordering.`);
