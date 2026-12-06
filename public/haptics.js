export const patterns = {
  single:[40], four:[60,60,60], six:[300,80,300,80,500], wicket:[120,60,120,60,120],
  'our wicket':[220,65,220,65,300], milestone:[50,40,100,40,200]
};
export function patternFor(event, team) {
  if (event.wicket) return event.team === team ? 'our wicket' : 'wicket';
  if (event.milestone) return 'milestone';
  if (event.runs === 6) return 'six';
  if (event.runs === 4) return 'four';
  return 'single';
}

export function waveform(path, pattern) {
  const total = Math.max(180, pattern.reduce((sum,ms) => sum+ms,0));
  let x = 0;
  let drawing = 'M0 20';
  pattern.forEach((ms,index) => {
    const height = index % 2 === 0 ? Math.max(2,15-ms/40) : 20;
    x += (ms / total) * 160;
    drawing += ` V${height} H${x.toFixed(2)}`;
  });
  path.setAttribute('d',drawing+' V20 H160');
}

function animatePattern(element, pattern, scale) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const elapsed = pattern.reduce((sum,ms) => sum+ms,0);
  const duration = elapsed+220;
  let time = 0;
  const frames = [{offset:0,transform:'scale(1)'}];
  pattern.forEach((ms,index) => {
    if (index % 2 === 0) {
      frames.push({offset:(time+Math.min(ms/2,70))/duration,transform:`scale(${scale})`});
    }
    time += ms;
    frames.push({offset:time/duration,transform:'scale(1)'});
  });
  frames.push({offset:1,transform:'scale(1)'});
  element.getAnimations().forEach(animation => animation.cancel());
  element.animate(frames,{duration});
}

export function createHaptics(phone,ring,path,badge) {
  let unlocked = false;
  let cleanup;
  const showBadge = () => {badge.textContent = unlocked ? 'Real haptics on' : 'Simulated haptics';};
  showBadge();
  return {
    unlock() {
      try {unlocked = matchMedia('(any-pointer: coarse)').matches && typeof navigator.vibrate === 'function' && navigator.vibrate(0);}
      catch {unlocked = false;}
      showBadge();
    },
    reset() {
      clearTimeout(cleanup);
      phone.classList.remove('shake','wicket','six');
      ring.getAnimations().forEach(animation => animation.cancel());
      path.setAttribute('d','M0 20 H160');
    },
    stop() {
      if (unlocked) navigator.vibrate(0);
    },
    play(kind, significance, {previewPath, previewRing, visible = true} = {}) {
      const pattern = patterns[kind];
      if (unlocked && !document.hidden) {
        try {unlocked = navigator.vibrate(pattern);}
        catch {unlocked = false;}
        showBadge();
      }
      if (previewPath) waveform(previewPath,pattern);
      if (previewRing) animatePattern(previewRing,pattern,1.18);
      if (!visible) return;
      waveform(path,pattern);
      const duration = Math.max(430,pattern.reduce((sum,ms) => sum+ms,0));
      phone.classList.remove('shake','wicket','six');
      void phone.offsetWidth; // Restart the frame animation for consecutive pulses.
      animatePattern(ring,pattern,1 + significance/600);
      phone.classList.add('shake');
      if (kind.includes('wicket')) phone.classList.add('wicket');
      if (kind === 'six') phone.classList.add('six');
      clearTimeout(cleanup);
      cleanup = setTimeout(() => {
        phone.classList.remove('shake','wicket','six');
      },duration);
    }
  };
}
