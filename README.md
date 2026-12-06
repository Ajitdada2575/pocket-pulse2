# Pocket Pulse

Pocket Pulse is a mobile-first cricket companion for fans who have to look away. Feel Mode turns important deliveries into recognizable haptic patterns. Catch-up Mode fills in what you missed with team-perspective stories sized to your available reading time.

## Run locally

Requires Node.js 20 or newer.

```sh
npm install
cp .env.example .env
npm run check
npm start
```

On Windows Command Prompt use `copy .env.example .env`. Add your Anthropic key to `.env` before starting to enable AI narration. Open [http://localhost:3000](http://localhost:3000). Use `npm run dev` for server restart on code changes.

## Demo

1. Pick a team and intensity, then press **Start match** to enable vibrations in browsers that support them.
2. For a short demo, choose **Try the final over** on setup. The chase opens with eight needed from six balls and the previous two overs ready to recap. Use the one-tap **60×** control to accelerate playback. Open **Haptic legend** to preview every pattern.
3. Tap **I’m back** and select a time budget. Use the card edges, arrow buttons, swipe up, or optional auto-advance to read. **Join live** marks the recap range as seen. Open any feed entry to jump directly to that delivery.
4. To replay after the finish, open **Match settings** and choose **Replay match**.

## Configuration

| Environment variable | Behavior |
|---|---|
| `ANTHROPIC_API_KEY` | Server-only key. With it absent, template-based offline narration is used. |
| `AI_MODEL` | Defaults to `claude-sonnet-5-5`. Try `claude-haiku-5-5` for a cheaper, faster model. |
| `PORT` | Defaults to 3000. The server binds to 0.0.0.0. |

## Deploy on Render

1. Extract the ZIP. Create an empty GitHub repository. Push the **contents** of the extracted `pocket-pulse` folder so `render.yaml` and `package.json` sit at the repository root. Keep `.env` local.
2. In the [Render dashboard](https://dashboard.render.com/), choose **New → Blueprint**, connect the repository, and apply the included blueprint. Enter your server-side `ANTHROPIC_API_KEY` when prompted.
3. Open the generated `onrender.com` URL. Check `/health` for `{"ok":true}` and `/api/config` for `{"aiEnabled":true}`. The config endpoint checks that a key is present.
4. On the app, use **Try the final over → I’m back → 2 min**. Confirm a card displays **AI narration**. Copy the root URL into the Dream11 form.

If you create a web service manually, set runtime **Node**, build command `npm install`, start command `npm start`, and health check path `/health`. Add your key under **Environment**. Render’s free service can take longer on the first visit after inactivity.

## How it works

- The replay uses 240 legal deliveries and four wides across two fictional innings. Server scoring uses match phase, scoring events, wickets in hand and chase pressure. A late single can feel important even when the same delivery early in the innings is ignored.
- Catch-up selects up to three moments per minute, sorted by match order after selection. The recap API takes a start index **exclusive** and end index **inclusive**, where −1 represents before the first ball. It asks Anthropic for one batch and validates its JSON, indexes, and word counts before using the text. An eight-second timeout, missing key, provider error, or malformed response triggers local templates. Requests are rate-limited to 20 catch-ups per minute per IP and recent matching requests share a bounded, in-memory cache.
- Native vibration uses the browser Vibration API. The simulator uses a ring, waveform, and highlight so the experience is visible on desktop and iOS. Dismissing or leaving three buzzes unacknowledged raises the threshold. At accelerated speeds, the feed keeps updating while an active vibration pattern finishes.
- The PWA caches the app shell and match data after its first successful visit. Offline catch-up uses the same moment selection and templates as the server. After static asset changes, increment the service-worker cache version before deployment.

## Limitations

- This is a simulated match. Replay pauses while reading a recap and resumes when you return. Records and engagement state last for the current page session.
- Web vibration and timers may be suppressed when the page is backgrounded, the device is locked, vibration settings are off, or the browser declines the request. Keep the page active for the best experience. Installed PWA support depends on the browser.
- Large narration batches can exceed the eight-second provider deadline and use offline narration. Cached AI output is held only in server memory.

## Submission note draft

Sports fans often have to look away during a match. A glance at the score tells them what changed, but they can still miss the key moments or spend their break scrolling through commentary.

I built Pocket Pulse to connect those two moments. While fans are busy, Feel Mode uses distinct haptic patterns for boundaries, wickets and milestones. The significance score uses chase pressure, so a routine single stays quiet and a late single can earn a buzz. Three ignored or dismissed pulses make the app buzz less. When fans return, they pick a time budget and get a short stack of missed moments, then rejoin the match. An on-screen simulator lets anyone try the experience.

I used ChatGPT Codex to help build the prototype and Anthropic’s Claude Messages API to write personalized narration for the selected deliveries in one batch. The app labels template-based narration when Claude is unavailable. The match is a fictional ball-by-ball replay.
