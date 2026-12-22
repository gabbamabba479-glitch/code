'use strict';
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const safe = url => (/^https:\/\//.test(url || '') ? url : '');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* Links and wallet details, from data.js */
document.querySelectorAll('[data-link]').forEach(a => {
  const url = safe(SITE[a.dataset.link]);
  if (url) { a.href = url; a.target = '_blank'; a.rel = 'noopener'; if (a.dataset.text) a.textContent = a.dataset.text; }
  else if ('optional' in a.dataset) a.remove();
});
const copy = async text => { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } };
for (const [key, blank] of [['ca', 'Not launched yet'], ['devWallet', 'Posted here at launch'], ['devBuy', 'Posted here at launch']]) {
  $(`f-${key}`).textContent = SITE[key] || blank;
  const b = $(`c-${key}`);
  if (!b) continue;
  b.hidden = !SITE[key];
  b.onclick = async () => { b.textContent = await copy(SITE[key]) ? 'Copied' : 'Select it'; setTimeout(() => { b.textContent = 'Copy'; }, 1600); };
}

/* Where things are right now: worked out from data.js, so it can't claim more than is true */
const live = MODES.filter(m => m.live).length;
for (const [yes, title, text] of [
  [true, 'Test modes', 'Three are built and have passed their test rounds.'],
  [!!safe(SITE.roblox), 'The Roblox game', safe(SITE.roblox) ? 'Open to play.' : 'Not public yet. The link goes here when it is.'],
  [live > 0, 'Community modes', live ? `${live} live in the game.` : MODES.length ? `${MODES.length} built and waiting for the next update.` : 'None yet. The first picked reply starts the log.'],
  [!!SITE.ca, 'The $CROWD coin', SITE.ca ? 'Launched. The contract address is on this page.' : 'Not launched yet. The contract address goes on this page when it is.'],
]) $('status').append(el('li', { className: yes ? 'yes' : '' }, el('b', { textContent: title }), el('span', { textContent: text })));

/* The mode log */
const list = $('log-list');
if (!MODES.length) {
  list.append(el('div', { className: 'empty' },
    el('img', { src: 'img/icon.svg', alt: '', width: 92, height: 99 }),
    el('div', {}, el('h3', { textContent: 'The first spot is still open' }), el('p', { textContent: 'No community modes yet. When the first reply gets picked and built, it shows up here with the sender\'s handle.' })),
    el('a', { className: 'btn pink', href: '#idea', textContent: 'Send an idea' })));
}
[...MODES].reverse().forEach(m => {
  const who = /^[A-Za-z0-9_]{1,15}$/.test(m.by || '') ? el('a', { href: `https://x.com/${m.by}`, textContent: `@${m.by}`, target: '_blank', rel: 'noopener' }) : 'someone on X';
  list.append(el('article', { className: 'mode' }, el('h3', { textContent: m.title }), el('q', { textContent: m.prompt }), el('p', {}, 'Sent by ', who, ` · ${m.date} · ${m.live ? 'In the game' : 'Built, coming in the next update'}`)));
});
const tests = el('ul');
for (const [key, r] of Object.entries(REPLAYS)) {
  const b = el('button', { className: 'btn line small', type: 'button', textContent: 'Watch the build' });
  b.setAttribute('aria-label', `Watch the ${r.title} build`);
  b.onclick = () => { play(key); $('top').scrollIntoView(); };
  tests.append(el('li', {}, el('img', { src: `img/${key}.webp`, alt: '', width: 1020, height: 780, loading: 'lazy' }), el('h3', { textContent: r.title }), el('q', { textContent: r.idea }), b));
}
list.after(el('div', { className: 'tests' }, el('h3', { textContent: 'Test modes we made ourselves' }), el('p', { textContent: 'These three check that the pipeline works. They aren\'t community ideas.' }), tests));

/* The idea check. Same rules as pipeline/rules.mjs: change both together. */
const MAX_IDEA = 280;
const TEXT_RULES = [
  [/https?:|www\.|\b[a-z0-9-]+\.(com|gg|io|xyz|fun|net|org|co|app|me)\b/i, 'links or web addresses'],
  [/rbxassetid|rbxasset:|roblox\.com\/asset/i, 'outside assets'],
  [/\b(crypto|solana|ethereum|bitcoin|tokens?|memecoin|wallets?|airdrop|pump\.?fun|nfts?|blockchain|presale)\b/i, 'crypto words'],
  [/\brobux\b/i, 'Robux'],
  [/\b(twitter|discord|telegram|tiktok|youtube|instagram|twitch|kick\.com|reddit)\b/i, 'other platforms'],
  [/\b(follow|subscribe|join)\s+(us|me|my|our)\b/i, 'following or joining something'],
  [/\$\s*CROWD\b|\bCROWD\s*coins?\b/i, 'the coin'],
];
const cleanIdea = t => String(t).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
function ideaProblem(idea) {
  if (idea.length > MAX_IDEA) return `it's longer than ${MAX_IDEA} characters`;
  if (/<\/?idea\b/i.test(idea)) return 'it contains markup';
  for (const [pattern, what] of TEXT_RULES) if (pattern.test(idea)) return `it mentions ${what}`;
  return null;
}
const box = $('idea-text'), state = $('idea-state'), send = $('idea-send');
const post = (/^https:\/\/(?:x|twitter)\.com\/\w+\/status\/(\d+)/.exec(SITE.post) || [])[1];
if (post) { send.textContent = 'Reply with it on X'; $('idea-note').textContent = 'This opens X with your idea filled in as a reply. Nothing is sent until you post it there.'; }
function check() {
  const idea = cleanIdea(box.value), bad = idea && ideaProblem(idea);
  $('idea-count').textContent = `${idea.length} / ${MAX_IDEA}`;
  const [cls, text] = !idea ? ['', 'Type an idea, or start from one of these.'] : bad ? ['bad', `This would be turned down because ${bad}.`] : idea.length < 12 ? ['', 'Add a bit more. What do players do?'] : ['good', 'This passes the word check. A person still picks what gets built.'];
  state.className = cls; if (state.textContent !== text) state.textContent = text;
  send.disabled = !!bad || idea.length < 12;
}
box.oninput = check;
['the floor is ice and the walls push you', 'everyone is a chicken guarding one golden egg', 'carry the bomb and pass it before it pops'].forEach(t => $('chips').append(el('button', { type: 'button', textContent: t, onclick: () => { box.value = t; check(); box.focus(); } })));
$('idea-form').onsubmit = async e => {
  e.preventDefault();
  const idea = cleanIdea(box.value);
  if (send.disabled) return;
  if (post) return void window.open(`https://x.com/intent/post?in_reply_to=${post}&text=${encodeURIComponent(idea)}`, '_blank', 'noopener');
  // Copy before opening X: once that tab takes over, this page can't write to the clipboard.
  box.value = idea; box.select();
  const ok = document.execCommand('copy') || await copy(idea);
  window.open(SITE.x, '_blank', 'noopener');
  if (ok) { state.className = 'good'; state.textContent = 'Copied. Paste it as a reply under any @Crowd_Coded post.'; }
  else { box.select(); state.className = ''; state.textContent = 'Your browser blocked copying. Copy it from the box, then reply on X.'; }
};
check();

/* The build replay. Each stage has a length in seconds; the world and the code follow the same clock. */
const STAGES = [['The idea', 2.4], ['Rule check', .9], ['Dev picks it', 1.1], ['AI writes it', 9.2], ['Test round', 15], ['Ready to publish', 3.4]];
const starts = STAGES.map((_, i) => STAGES.slice(0, i).reduce((a, s) => a + s[1], 0)), END = starts[5] + STAGES[5][1];
const BUILD = starts[3], TEST = starts[4];
const keys = Object.keys(REPLAYS), scene = $('scene'), pre = $('r-code');
let key = keys[0], T = 0, playing = !calm.matches, lit = -1, stage = -1, typed = -1, clock = 0, spun = 0, tilt = 0;

const tabs = keys.map(k => $('tabs').appendChild(el('button', { type: 'button', textContent: REPLAYS[k].title, onclick: () => play(k) })));
const steps = STAGES.map(([name], i) => { const b = el('button', { type: 'button', textContent: name, onclick: () => { T = starts[i] + (i === 4 ? .01 : 0); clean = false; show(); } }, el('i')); $('stages').append(el('li', {}, b)); return b; });
let clean = false;

function paint(line) {
  const row = el('div'), re = /("(?:[^"\\]|\\.)*")|\b(local|function|if|then|end|for|do|in|and|or|not|return|true|false|else|elseif|while)\b|\b(\d+(?:\.\d+)?)\b|([A-Za-z_]\w*)(?=\()/g;
  let at = 0, m;
  while ((m = re.exec(line))) { row.append(line.slice(at, m.index), el('span', { className: m[1] ? 's' : m[2] ? 'k' : m[3] ? 'n' : 'f', textContent: m[0] })); at = re.lastIndex; }
  row.append(line.slice(at));
  return row;
}
function play(k, from = 0) {
  key = k; T = from; lit = stage = typed = -1; clean = false;
  const r = REPLAYS[k];
  if (!world) scene.style.backgroundImage = `url(img/${k}.webp)`; // no 3D on this device: show a still
  tabs.forEach((b, i) => b.setAttribute('aria-pressed', keys[i] === k));
  $('r-file').textContent = r.file; $('r-lines').textContent = `Part of a ${r.total}-line file`;
  pre.replaceChildren(...r.code.map(paint)); pre.scrollTop = 0;
  show();
}
function show() { // everything in the panel that depends on the clock
  const r = REPLAYS[key], n = starts.findLastIndex(s => T >= s), chars = T >= starts[1] ? r.idea.length : Math.ceil(r.idea.length * T / (starts[1] - .4));
  if (chars !== typed) $('r-idea').textContent = r.idea.slice(0, typed = chars);
  const on = Math.floor(clamp((T - BUILD) / (STAGES[3][1] - .8)) * r.code.length);
  if (on !== lit) {
    lit = on; [...pre.children].forEach((d, i) => d.classList.toggle('on', i < on));
    if (n === 3 && pre.children[on]) pre.scrollTop = pre.children[on].offsetTop - pre.offsetTop - pre.clientHeight * .6;
  }
  if (n !== stage) { stage = n; steps.forEach((b, i) => { b.classList.toggle('done', i < n); i === n ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'); }); }
  steps.forEach((b, i) => b.style.setProperty('--p', clamp((T - starts[i]) / STAGES[i][1]).toFixed(3)));
}
const pause = $('pause');
const setPlaying = on => { playing = on; pause.textContent = on ? 'Pause' : 'Play'; };
pause.onclick = () => setPlaying(!playing);

let world = null;
try { world = World($('world')); } catch (e) { console.warn('3D view unavailable:', e.message); }
if (world) {
  scene.classList.add('on');
  let drag = null;
  scene.onpointerdown = e => { drag = [e.clientX, e.clientY, spun, tilt]; scene.setPointerCapture(e.pointerId); scene.classList.add('drag'); };
  scene.onpointermove = e => { if (!drag) return; spun = drag[2] - (e.clientX - drag[0]) * .007; tilt = clamp(drag[3] + (e.pointerType === 'touch' ? 0 : (e.clientY - drag[1]) * .004), -.15, .55); clean = false; };
  scene.onpointerup = scene.onpointercancel = () => { drag = null; scene.classList.remove('drag'); };
} else document.querySelector('.hint').hidden = true;

// The crew waiting around the idea, before building starts.
function lot(w, b, t) {
  const s = pop(T / .5) * (1 - clamp(b / .35)); if (s <= .02) return;
  w.box(0, -1, 0, 46 * s, 2, 46 * s, C.deep, 1);
  w.box(0, 15 + Math.sin(t * 2) * 1.2, 0, 8 * s, 8 * s, 8 * s, stage >= 2 ? C.yellow : C.white, 1.6, t * .9, stage >= 2 ? 2 : 0);
  CREW.forEach((c, i) => { const a = i / 5 * Math.PI * 2 + .3; w.robot(Math.sin(a) * 15, Math.abs(Math.sin(t * 4 + i)) * (stage >= 2 ? 3 : .5), Math.cos(a) * 15, 1.7 * s, a + (Math.cos(a) > 0 ? 0 : Math.PI), c, { arms: stage >= 2 ? 1 : 0, blink: blinkAt(t, i) }); });
}
// Three robots on hover boards who fly around the world while it's being built.
function builders(w, b, t, s) {
  const size = pop((b - .3) / .6) * (1 - clamp((T - TEST + .5) / .5)); if (size <= .02) return;
  for (let i = 0; i < 3; i++) {
    const a = t * .55 + i * 2.1, R = s.cam.reach * .56, x = Math.sin(a) * R, z = Math.cos(a) * R, y = s.cam.target[1] + 12 + i * 5 + Math.sin(t * 1.7 + i * 2) * 3;
    w.box(x, y - .9, z, 11 * size, 1.6 * size, 8 * size, C.white, .7, a + 1.57);
    w.robot(x, y, z, 2 * size, a + 1.57, CREW[i], { arms: .5 + .5 * Math.sin(t * 6 + i * 2), blink: blinkAt(t, i) });
  }
}
// The whole crew comes back to celebrate once a build is ready.
function finish(w, t, s) {
  const e = T - starts[5], size = pop(e / .5) * (1 - clamp((T - END + .4) / .4)); if (e <= 0 || size <= .02) return;
  const y = s.cheer ?? s.cam.target[1] + 10, turn = s.cam.yaw;
  w.box(0, y - 1.2, 0, 52 * size, 2, 15 * size, C.white, 1, turn);
  CREW.forEach((c, i) => { const x = (i - 2) * 10 * size; w.robot(x * Math.cos(turn), y + Math.abs(Math.sin(t * 5 + i * .8)) * 3.5, -x * Math.sin(turn), 1.75 * size, turn, c === C.white ? C.blue : c, { arms: 1, blink: blinkAt(t, i) }); });
}
function draw() {
  const s = SCENES[key], b = T - BUILD, p = T >= TEST ? T - TEST : -1, wide = matchMedia('(min-width: 960px)').matches;
  const more = b < .35 ? (lot(world, b, clock), {}) : {};
  if (b > 0) { builders(world, b, clock, s); finish(world, clock, s); }
  const out = b > 0 ? s.draw(world, p >= 0 ? 99 : b, p, clock) : more, a = scene.clientWidth / scene.clientHeight;
  const near = b <= 0 ? .72 : mix(.72, 1, clamp(b / 1.4) ** .5), aim = b <= 0 ? [0, 7, 0] : s.cam.target.map((v, i) => mix([0, 7, 0][i], v, clamp(b / 1.4)));
  // On wide screens the world gets the space to the right of the text and backs off until it fits there.
  const W = scene.clientWidth, text = wide ? (Math.max(20, (W - 1180) / 2) + Math.min(520, W * .44)) / W : 0;
  const fit = Math.max(s.cam.dist, 58 / (.2553 * a * (1 - text)));
  world.frame({ ...s.cam, target: aim, dist: fit * near, yaw: s.cam.yaw + spun + Math.sin(clock * s.cam.spin * 2) * .35, pitch: Math.min(1.3, s.cam.pitch + tilt), fov: .5, off: [text, 0], time: clock, ...out });
}

let inView = true, last = 0, slow = 0;
new IntersectionObserver(([e]) => { inView = e.isIntersecting; }).observe($('top'));
addEventListener('resize', () => { clean = false; });
function tick(now) {
  requestAnimationFrame(tick);
  const gap = (now - last) / 1000, dt = Math.min(gap, .1); last = now;
  if (!inView) return;
  if (playing) {
    clock += dt; T += dt; clean = false;
    if (T >= END) play(keys[(keys.indexOf(key) + 1) % keys.length]); else show();
    // Drop the resolution on devices that can't keep up.
    if (world && gap < .5) { slow = slow * .95 + gap * .05; if (slow > .03 && world.dpr > .8) { world.dpr = Math.max(.8, Math.min(world.dpr, devicePixelRatio) - .25); slow = .016; } }
  }
  if (world && !clean) { draw(); clean = true; }
}
// Start partway into the first build, so the page never opens on an empty scene. With reduced motion, hold on a finished one.
play(keys[0], calm.matches ? TEST + 6 : BUILD + 4.4);
setPlaying(playing);
requestAnimationFrame(tick);
