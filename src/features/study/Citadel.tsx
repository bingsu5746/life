// 습관 성채 그림: 습관을 하나 체크하면 그 습관 구역의 창문에 불이 켜지고, 다 하면 꼭대기 봉화가 켜진다
import { useEffect, useRef } from 'react';

/** 습관마다 다른 불빛 (차례대로 돌려 쓴다) */
export const LIGHTS = ['#ffd07a', '#ff9c86', '#a9dfe0', '#c6e394', '#dfb8f2', '#f4f0e6'];
export const lightOf = (i: number) => LIGHTS[i % LIGHTS.length];

const rnd = (n: number) => {
  const x = Math.sin(n * 127.1 + 3.7) * 43758.5;
  return x - Math.floor(x);
};
const DY = 160;
const WIN: [number, number][] = [];

/** 탑 하나: [가운데 x, 너비, 꼭대기 y, 지붕 높이, 창문 마지막 y] */
function tower([x, w, y, rh, wb]: number[], front = false): string {
  const a = x - w / 2;
  const b = x + w / 2;
  const t = y + DY;
  const bt = 930;
  const [c, s, r] = front ? ['#3d1420', '#2a0c17', '#250a15'] : ['#5b1e29', '#451621', '#3a111d'];
  let o =
    `<path d="M${a} ${t}H${b}V${bt}H${a}Z" fill="${c}"/><path d="M${a} ${t}h${w * 0.42}V${bt}H${a}Z" fill="${s}"/><path d="M${b - 3} ${t}h3V${bt}h-3Z" fill="#c4553f"/>` +
    `<path d="M${x - w * 0.64} ${t + 8}Q${x - w * 0.2} ${t - rh * 0.35} ${x} ${t - rh}Q${x + w * 0.2} ${t - rh * 0.35} ${x + w * 0.64} ${t + 8}Z" fill="${r}"/>` +
    `<path d="M${x} ${t - rh}Q${x + w * 0.2} ${t - rh * 0.35} ${x + w * 0.64} ${t + 8}h-7Q${x + w * 0.16} ${t - rh * 0.3} ${x} ${t - rh}Z" fill="#d8654a"/>`;
  const n = w > 94 ? 3 : w > 70 ? 2 : 1;
  for (let q = y + 32; q <= wb; q += n === 3 ? 42 : 44)
    for (let k = 0; k < n; k++) {
      const wx = x + (k - (n - 1) / 2) * (w / (n + 0.35));
      const wy = q + DY;
      const i = WIN.length;
      WIN.push([wx, wy]);
      o += `<circle class="g" data-i="${i}" cx="${wx}" cy="${wy}" r="27"/><path class="w" data-i="${i}" d="M${wx - 6} ${wy + 11}v-14a6 7 0 0 1 12 0v14Z"/>`;
    }
  return o;
}

const pine = ([x, y, h]: number[]) =>
  `<path d="M${x} ${y - h}Q${x + h * 0.06} ${y - h * 0.6} ${x + h * 0.2} ${y - h * 0.45}L${x + h * 0.09} ${y - h * 0.47}Q${x + h * 0.14} ${y - h * 0.2} ${x + h * 0.27} ${y}H${x - h * 0.27}Q${x - h * 0.14} ${y - h * 0.2} ${x - h * 0.09} ${y - h * 0.47}L${x - h * 0.2} ${y - h * 0.45}Q${x - h * 0.06} ${y - h * 0.6} ${x} ${y - h}Z"/>`;

/** 늘 같은 그림이라 한 번만 만든다 (사용자가 적은 글은 들어가지 않는다) */
const SCENE = (() => {
  const stars = Array.from({ length: 90 }, (_, i) => `<circle cx="${-700 + rnd(i) * 2200}" cy="${-500 + rnd(i + 200) * 1000}" r="${0.8 + rnd(i + 400) * 1.5}" fill="#f7dcc8" opacity="${0.25 + rnd(i + 600) * 0.6}"/>`).join('');
  let wall = '';
  for (let x = 104; x < 708; x += 24) wall += `M${x} 802v-14h13v14Z`;
  const back = [[262, 58, 420, 90, 480], [338, 58, 350, 100, 460], [470, 56, 360, 95, 440], [556, 60, 430, 90, 470], [400, 100, 270, 120, 585]].map((t) => tower(t)).join('');
  const front = [[128, 60, 580, 80, 690], [205, 80, 520, 95, 690], [300, 90, 500, 100, 690], [500, 92, 490, 105, 690], [600, 84, 530, 95, 690], [684, 58, 590, 78, 690]].map((t) => tower(t, true)).join('');
  return `<defs><radialGradient id="ct-bg"><stop stop-color="#fff3cf"/><stop offset=".25" stop-color="#ffd98a" stop-opacity=".75"/><stop offset="1" stop-color="#ffb36a" stop-opacity="0"/></radialGradient>${LIGHTS.map((c, i) => `<radialGradient id="ct-q${i}"><stop stop-color="${c}" stop-opacity=".9"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}
<radialGradient id="ct-ry" gradientUnits="userSpaceOnUse" cx="400" cy="306" r="310"><stop stop-color="#ffe9b0"/><stop offset="1" stop-color="#ffe9b0" stop-opacity="0"/></radialGradient><linearGradient id="ct-mt" x2="0" y2="1"><stop stop-color="#8c3034"/><stop offset="1" stop-color="#c95a45"/></linearGradient><linearGradient id="ct-mn" x1="0" x2="1"><stop stop-color="#f3b98c"/><stop offset="1" stop-color="#ffeccb"/></linearGradient></defs>
${stars}<circle cx="664" cy="420" r="150" fill="url(#ct-bg)" opacity=".3"/><circle cx="664" cy="420" r="66" fill="url(#ct-mn)"/><circle cx="640" cy="404" r="12" fill="#e2a47c" opacity=".5"/><circle cx="676" cy="446" r="17" fill="#e2a47c" opacity=".4"/><circle cx="690" cy="396" r="7" fill="#e2a47c" opacity=".5"/>
<g class="cloud" fill="#d9694c" opacity=".55"><path d="M-300 500q90-34 190-12t210-8q-60 34-190 34t-210-14Z"/><path d="M520 478q100-26 170-6t230-4q-90 32-220 28t-180-18Z"/><path d="M40 392q70-22 130-6t150-6q-60 26-140 24t-140-12Z"/></g>
<path d="M-900 960V700Q-600 560-420 640T-120 590Q0 480 70 590T260 640Q420 560 560 640T760 560Q850 500 940 620T1240 590 1700 680V960Z" fill="url(#ct-mt)"/>
<path d="M-900 960V780Q-560 660-330 740T40 700Q160 660 300 740T640 720Q800 640 960 730T1700 740V960Z" fill="#7a2730"/>
<circle class="dawn" cx="400" cy="620" r="520" fill="url(#ct-bg)"/>
${back}<g class="beacon"><g class="rays" fill="url(#ct-ry)" opacity=".5">${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M400 306L372 -10H428Z" transform="rotate(${a} 400 306)"/>`).join('')}</g><circle cx="400" cy="306" r="110" fill="url(#ct-bg)"/><path d="M400 280q16 18 9 32a10 10 0 0 1-18 0q-5-13 9-32Z" fill="#fff6da"/></g>
<path d="${wall}M100 802H712V930H100Z" fill="#34101c"/>${front}
<path d="M366 900v-54a34 40 0 0 1 68 0v54Z" fill="#1a0710"/><path class="w gate" d="M374 900v-52a26 32 0 0 1 52 0v52Z"/><path d="M387 822V900M400 816V900M413 822V900M374 850H426M374 874H426" stroke="#1a0710" stroke-width="3.5"/>
<path d="M-900 960V900Q-500 850-200 896T120 884Q400 850 690 884T1000 890 1700 880V960Z" fill="#21091a"/><path d="M380 884Q390 910 340 930T330 960H470Q400 940 424 914T422 884Z" fill="#5b1e29"/>
<g fill="#13060d">${[[-260, 964, 170], [-170, 970, 120], [-90, 966, 190], [0, 968, 140], [84, 968, 120], [150, 970, 84], [650, 970, 90], [716, 968, 135], [800, 966, 180], [880, 970, 120], [980, 966, 190], [1080, 968, 150]].map(pine).join('')}</g>`;
})();

// 왼쪽부터 차례: 습관마다 이웃한 창문들을 한 구역으로 갖는다
const RANK: number[] = [];
WIN.map((_, i) => i)
  .sort((a, b) => WIN[a][0] - WIN[b][0])
  .forEach((w, r) => (RANK[w] = r));
const zone = (i: number, n: number) => Math.min(n - 1, Math.floor((RANK[i] * n) / WIN.length));
const still = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** done: 습관 차례대로 했는지. from: 방금 체크한 단추 (불씨가 거기서 날아간다) */
export function Citadel({ done, from }: { done: boolean[]; from: React.RefObject<{ i: number; el: Element } | null> }) {
  const box = useRef<HTMLDivElement>(null);
  const was = useRef<boolean[] | null>(null);
  const key = done.map(Number).join('');
  useEffect(() => {
    const el = box.current!;
    const wins = [...el.querySelectorAll<SVGElement>('.w[data-i]')];
    const glows = [...el.querySelectorAll<SVGElement>('.g')];
    const list = [...key].map((x) => x === '1');
    const n = list.length;
    const spark = from.current;
    from.current = null;
    const fresh = spark && was.current?.length === n && !was.current[spark.i] && list[spark.i] && !still() ? spark : null;
    let k = 0;
    wins.forEach((w, i) => {
      const h = n ? zone(i, n) : -1;
      const on = h >= 0 && list[h];
      const delay = fresh && h === fresh.i ? `${500 + k++ * 45}ms` : '0ms';
      for (const e of [w, glows[i]]) {
        if (h >= 0) e.style.setProperty('--c', lightOf(h));
        e.style.transitionDelay = delay;
        e.classList.toggle('on', on);
      }
      if (h >= 0) glows[i].setAttribute('fill', `url(#ct-q${h % LIGHTS.length})`);
    });
    el.querySelector('.gate')!.classList.toggle('on', list.some(Boolean));
    const full = n > 0 && list.every(Boolean);
    el.classList.toggle('full', full);
    if (fresh) {
      fly(fresh.el, wins.filter((_, i) => zone(i, n) === fresh.i), lightOf(fresh.i));
      if (full) lanterns(el);
    }
    was.current = list;
  }, [key, from]);
  const n = done.filter(Boolean).length;
  return (
    <div ref={box} className="ct" role="img" aria-label={done.length ? `성채: 습관 ${done.length}개 중 ${n}개에 불이 켜짐` : '불 꺼진 성채'}>
      <Scene />
    </div>
  );
}

/** 그림은 다시 그리지 않는다 (불은 위에서 class 로만 켠다) */
function Scene() {
  return <svg viewBox="60 190 680 770" preserveAspectRatio="xMidYMax meet" aria-hidden dangerouslySetInnerHTML={HTML} />;
}
const HTML = { __html: SCENE };

/** 불씨: 체크 단추에서 창문들로 */
function fly(from: Element, to: Element[], color: string) {
  const f = from.getBoundingClientRect();
  to.slice(0, 16).forEach((w, k) => {
    const r = w.getBoundingClientRect();
    const e = document.createElement('div');
    e.className = 'ct-spark';
    e.style.background = color;
    e.style.boxShadow = `0 0 14px 3px ${color}`;
    document.body.append(e);
    const [x0, y0, x1, y1] = [f.x + f.width / 2 - 5, f.y + f.height / 2 - 5, r.x + r.width / 2 - 5, r.y + r.height / 2 - 5];
    const mx = (x0 + x1) / 2 + (rnd(k) - 0.5) * 120;
    const my = Math.min(y0, y1) - 30 - rnd(k + 9) * 70;
    const frames = Array.from({ length: 13 }, (_, q) => {
      const u = q / 12;
      const v = 1 - u;
      return { transform: `translate(${v * v * x0 + 2 * u * v * mx + u * u * x1}px,${v * v * y0 + 2 * u * v * my + u * u * y1}px) scale(${1 - u * 0.45})`, opacity: q === 0 ? 0 : q === 12 ? 0.2 : 1 };
    });
    void e.animate(frames, { duration: 650 + k * 28, delay: k * 28, easing: 'ease-in-out' }).finished.catch(() => {}).then(() => e.remove());
  });
}

/** 다 했을 때 떠오르는 등불 */
function lanterns(box: HTMLElement) {
  const s = box.getBoundingClientRect();
  for (let k = 0; k < 18; k++) {
    const e = document.createElement('div');
    e.className = 'ct-lantern';
    box.append(e);
    const x = s.width * (0.1 + rnd(k + 30) * 0.8);
    const y = s.height * (0.75 + rnd(k + 60) * 0.15);
    const h = s.height * (0.6 + rnd(k + 80) * 0.4);
    const z = 0.5 + rnd(k) * 0.7;
    void e
      .animate(
        [{ transform: `translate(${x}px,${y}px) scale(${z})`, opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 0.9, offset: 0.7 }, { transform: `translate(${x + (rnd(k + 5) - 0.5) * 140}px,${y - h}px) scale(${z * 0.6})`, opacity: 0 }],
        { duration: 5000 + rnd(k + 7) * 3500, delay: 900 + k * 130, easing: 'ease-out' },
      )
      .finished.catch(() => {})
      .then(() => e.remove());
  }
}
