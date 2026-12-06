export class Player {
  index = -1;
  speed = 5;
  running = false;
  constructor(events, onBall, onState) {
    this.events = events;
    this.onBall = onBall;
    this.onState = onState;
  }
  tick() {
    this.index++;
    const finished = this.index === this.events.length-1;
    this.onBall(this.events[this.index],finished);
    if (finished) this.pause();
    else if (this.running) this.schedule();
  }
  schedule() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.tick(), 9000 / this.speed);
  }
  start(immediate = false) {
    if (this.running || this.index >= this.events.length-1) return;
    this.running = true;
    this.onState(true);
    if (immediate) this.tick();
    else this.schedule();
  }
  pause() {
    this.running = false;
    clearTimeout(this.timer);
    this.onState(false);
  }
  setSpeed(speed) {
    this.speed = speed;
    if (this.running) this.schedule();
  }
}
