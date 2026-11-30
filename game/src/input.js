// Keyboard and mouse, read once per frame: movement axes, the aim angle from the
// mouse, and edge-triggered actions (swing, eat, craft) that fire exactly once.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  let mouseX = 0;
  let mouseY = 0;
  let mouseDown = false;
  let mousePressed = false;

  function keyName(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    const key = keyName(event);
    if (!event.repeat) pressed.add(key);
    keys.add(key);
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(keyName(event));
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button === 0) {
      mouseDown = true;
      mousePressed = true;
    }
  });
  window.addEventListener('mouseup', () => {
    mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  function axis(neg, pos) {
    return (keys.has(pos) ? 1 : 0) - (keys.has(neg) ? 1 : 0);
  }

  return {
    /** Movement and actions for this frame; `camera` converts screen to world. */
    read(player, camera) {
      const mx = axis('a', 'd') + axis('ArrowLeft', 'ArrowRight');
      const my = axis('w', 's') + axis('ArrowUp', 'ArrowDown');
      let aimAngle = NaN;
      const worldMouse = camera.toWorld(mouseX, mouseY);
      if (worldMouse) aimAngle = Math.atan2(worldMouse.y - player.y, worldMouse.x - player.x);
      const swing = mousePressed || mouseDown || pressed.has(' ') || keys.has(' ');
      const gather = keys.has('e');
      const eat = pressed.has('q');
      let craft = null;
      if (pressed.has('1')) craft = '1';
      else if (pressed.has('2')) craft = '2';
      else if (pressed.has('3')) craft = '3';
      pressed.clear();
      mousePressed = false;
      return { mx, my, aimAngle, swing, gather, eat, craft, mouseDown };
    },
    /**
     * One-shot actions the shell (title, pause, game over) needs. `screen` is the
     * current screen ('title' | 'play' | 'paused' | 'over'). Only the keys this
     * call acts on are consumed: gameplay keys (Space to swing, Q to eat, 1/2/3
     * to build) are left in `pressed` for read() to consume on the play step
     * that follows, in the same frame. Clearing the whole set here used to eat
     * every swing, meal and build before read() ever saw it.
     */
    takeActions(screen) {
      let actions = 0;
      const confirm = pressed.has('Enter') || pressed.has(' ') || mousePressed;
      if (screen === 'title' || screen === 'over') {
        if (confirm) actions |= ACTION_CONFIRM;
        pressed.delete('Enter');
        pressed.delete(' ');
        mousePressed = false;
      } else if (screen === 'play') {
        if (pressed.has('p') || pressed.has('Escape')) actions |= ACTION_PAUSE;
        pressed.delete('p');
        pressed.delete('Escape');
      } else {
        if (pressed.has('p') || pressed.has('Escape')) actions |= ACTION_PAUSE;
        if (confirm) actions |= ACTION_CONFIRM;
        pressed.delete('p');
        pressed.delete('Escape');
        pressed.delete('Enter');
        pressed.delete(' ');
        mousePressed = false;
      }
      return actions;
    },
    isMutedToggle() {
      if (pressed.has('m')) {
        pressed.delete('m');
        return true;
      }
      return false;
    },
    isRestart() {
      if (pressed.has('r')) {
        pressed.delete('r');
        return true;
      }
      return false;
    },
  };
}
