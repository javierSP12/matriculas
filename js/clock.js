// The clock of both games: it runs only while there is something to answer, and running out just means no bonus.
export function gameClock(box, limit) {
  let spent = 0; let since = 0; let timer;
  const [text, bar] = [box.querySelector('b'), box.querySelector('i')];
  const secs = () => (spent + (since ? Date.now() - since : 0)) / 1000;
  const draw = () => {
    const left = Math.max(0, limit - secs()); text.textContent = Math.ceil(left); bar.style.scale = `${left / limit} 1`;
    box.classList.toggle('low', left <= limit / 4); if (!left) clearInterval(timer);
  };
  const hold = () => { if (since) spent += Date.now() - since; since = 0; clearInterval(timer); draw(); };
  const run = () => { if (since) return; since = Date.now(); clearInterval(timer); timer = setInterval(draw, 100); draw(); };
  return { secs, run, hold, restart() { hold(); spent = 0; run(); } };
}
