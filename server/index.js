import 'dotenv/config';
import express from 'express';
import rateLimit from 'express-rate-limit';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {significance} from './scoring.js';
import {selectMoments} from './narration-fallback.js';
import {aiEnabled,narrate} from './ai.js';

const match = JSON.parse(readFileSync(new URL('../data/match.json',import.meta.url)));
match.events.forEach((event,index) => {event.significance = significance(event,match.events[index-1]);});
const app = express();
const cache = new Map();
app.disable('x-powered-by');
if (process.env.RENDER === 'true') app.set('trust proxy',1);
app.use((request,response,next) => {
  response.set('X-Content-Type-Options','nosniff');
  response.set('Referrer-Policy','no-referrer');
  response.set('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'");
  next();
});
app.get('/health',(_req,res) => res.json({ok:true}));
app.get('/api/config',(_req,res) => res.json({aiEnabled:aiEnabled()}));
app.get(['/api/match','/data/match.json'],(_req,res) => res.json(match));
app.get('/narration-fallback.js',(_req,res) => res.sendFile(fileURLToPath(new URL('./narration-fallback.js',import.meta.url))));
const limiter = rateLimit({windowMs:60000,limit:20,standardHeaders:'draft-7',legacyHeaders:false,
  message:{error:'Too many catch-ups. Try again in a minute.'}});
app.post('/api/catchup',limiter,express.json({limit:'4kb'}),async (req,res,next) => {
  try {
    const {fromBallIndex:from,toBallIndex:to,minutes,favoriteTeam,hinglish=false,direct=false} = req.body ?? {};
    const team = match.teams.find(entry => entry.id === favoriteTeam);
    if (!team || !Number.isInteger(from) || !Number.isInteger(to) || from < -1 || to < from ||
        to >= match.events.length || typeof minutes !== 'number' || !Number.isFinite(minutes) ||
        minutes < 1 || minutes > 20 || typeof hinglish !== 'boolean' || typeof direct !== 'boolean' ||
        (direct && to !== from + 1)) return res.status(400).json({error:'Invalid catch-up range or settings.'});
    const key = JSON.stringify([from,to,minutes,team.id,hinglish,direct]);
    const events = selectMoments(match.events,from,to,minutes,direct);
    let entry = cache.get(key);
    if (!entry || entry.expires < Date.now()) {
      entry = {expires:Date.now()+300000,promise:narrate(events,team,hinglish)};
      cache.set(key,entry);
      if (cache.size > 128) cache.delete(cache.keys().next().value);
      entry.promise.then(result => {
        if (result.source === 'Offline narration' && aiEnabled()) entry.expires = Date.now()+15000;
      });
    }
    const result = await entry.promise;
    res.json({source:result.source,cards:result.lines.map((line,i) => ({...events[i],...line}))});
  } catch(error) { next(error); }
});
app.use(express.static(fileURLToPath(new URL('../public',import.meta.url))));
app.use((error,_req,res,_next) => {
  const status = error.status === 413 ? 413 : error.status === 400 ? 400 : 500;
  res.status(status).json({error:status === 500 ? 'Catch-up is temporarily unavailable.' : 'Invalid request body.'});
});
const port = process.env.PORT || 3000;
app.listen(port,'0.0.0.0',() => console.log(`Pocket Pulse listening on ${port}`));
