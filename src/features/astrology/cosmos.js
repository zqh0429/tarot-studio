import { $, esc, set } from '../../core/dom.js';
import { lang, t, tr } from '../../core/i18n.js';
import { getReading, state } from '../../core/state.js';
import { ArcanaAstro } from './astro.js';
import { birthCities, cityGroups } from './cities.js';
import { cards, name } from '../tarot/catalog.js';
import { portrait } from '../tarot/decks.js';
import { verdictIn } from '../tarot/rules.js';
import { plans } from '../tarot/spreads.js';

// Local-only profile. Nothing in the ephemeris or rendering path sends user data.
const Cosmos = (() => {
  'use strict';
  const zodiac = [
    '白羊|Aries',
    '金牛|Taurus',
    '双子|Gemini',
    '巨蟹|Cancer',
    '狮子|Leo',
    '处女|Virgo',
    '天秤|Libra',
    '天蝎|Scorpio',
    '射手|Sagittarius',
    '摩羯|Capricorn',
    '水瓶|Aquarius',
    '双鱼|Pisces',
  ];
  const styles = [
    '先迈出一步，再根据反馈调整|starting boldly, then adjusting',
    '在稳定的节奏里积累|building steadily',
    '用交流和尝试拓宽选择|learning through dialogue',
    '先照顾安全感和归属感|seeking safety and belonging',
    '用创意和表达建立信心|building confidence through expression',
    '把细节拆成可以练习的步骤|improving through small, precise steps',
    '协调不同需求与公平感|balancing needs and fairness',
    '看清深层动机与信任边界|exploring motives and trust',
    '通过探索拓宽视野|broadening your perspective',
    '在长期计划中承担责任|taking responsibility over time',
    '从新的角度看待群体和独立性|rethinking independence and community',
    '通过想象和共情理解感受|making sense of feelings through empathy',
  ];
  const points = {
    Sun: [
      '☉',
      '太阳|Sun',
      '核心自我|Identity',
      '你希望主动选择的生活方向|The direction you choose for yourself',
    ],
    Moon: [
      '☽',
      '月亮|Moon',
      '内在情绪|Emotions',
      '情绪反应和被照顾的需要|Emotional responses and the need for care',
    ],
    ASC: [
      '↑',
      '上升|Ascendant',
      '外在表达|Expression',
      '接近陌生环境的第一反应|Your first response to unfamiliar situations',
    ],
    MC: [
      'MC',
      '天顶|Midheaven',
      '社会方向|Public role',
      '希望在公共领域留下的印象|The impact you want to have in public life',
    ],
    Mercury: [
      '☿',
      '水星|Mercury',
      '思考沟通|Communication',
      '理解信息和表达观点的方式|How you process and express ideas',
    ],
    Venus: [
      '♀',
      '金星|Venus',
      '价值关系|Values',
      '你欣赏什么、如何表达亲近|Your preferences and ways of connecting',
    ],
    Mars: [
      '♂',
      '火星|Mars',
      '行动动力|Drive',
      '如何采取行动和处理冲突|Taking action and handling conflict',
    ],
    Jupiter: [
      '♃',
      '木星|Jupiter',
      '探索成长|Expansion',
      '信念、学习与探索的方向|Belief, learning and exploration',
    ],
    Saturn: [
      '♄',
      '土星|Saturn',
      '责任边界|Limits',
      '限制之下的耐心与长期承诺|Patience and commitment under constraints',
    ],
    Uranus: [
      '♅',
      '天王星|Uranus',
      '独立改变|Change',
      '你想尝试的新路径|Alternatives you want to try',
    ],
    Neptune: [
      '♆',
      '海王星|Neptune',
      '想象直觉|Imagination',
      '愿景与现实之间的距离|The space between vision and reality',
    ],
    Pluto: [
      '♇',
      '冥王星|Pluto',
      '深层转化|Renewal',
      '面对结束、重建与掌控感|Endings, rebuilding and control',
    ],
  };
  const domains = [
    '自我呈现|identity',
    '资源与收入|resources',
    '学习与交流|learning',
    '家庭与根基|home',
    '创造与恋爱|creativity and love',
    '习惯与工作|daily work',
    '伙伴关系|partnerships',
    '共享资源|shared resources',
    '深造与远行|higher learning',
    '职业与声望|career',
    '友谊与社群|community',
    '独处与休息|retreat',
  ];
  const aspects = {
    0: '合相|conjunction',
    60: '六合|sextile',
    90: '刑相|square',
    120: '拱相|trine',
    180: '对冲|opposition',
  };
  const glyphs = '♈♉♊♋♌♍♎♏♐♑♒♓';
  const sign = (d) => Math.floor(d / 30),
    signName = (d) => tr(zodiac[sign(d)]),
    label = (b) => tr(points[b][1]);
  const house = (c, d) => (c.timeKnown ? ((sign(d) - sign(c.asc) + 12) % 12) + 1 : null);
  const houseText = (n) => (lang === 'zh' ? `第 ${n} 宫` : `House ${n}`);
  const span = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
  const pos = (c) => ({ ...c.planets, ...(c.timeKnown ? { ASC: c.asc, MC: c.mc } : {}) });
  const key = 'arcana.birth.v1';
  let profile = null,
    chart = null,
    book = null,
    rules = null,
    active = 'Sun',
    use = false,
    ready = false,
    failed = false,
    fromTarot = false,
    savedTime = '',
    renderedChart = null,
    renderedLang = '',
    renderedClassics = false;
  const val = (id) => $(id).value.trim();
  function chartSummary(c) {
    if (!c) return '';
    const positions = pos(c);
    const items = ['Sun', 'Moon', 'ASC']
      .filter((b) => b in positions)
      .map((b) =>
        `${points[b][0]} ${c.uncertain.includes(b) ? tr('跨座|Var') : signName(positions[b])}`,
      );
    if (!c.timeKnown) items.push(tr('时间未知|No time'));
    return items.join(' · ');
  }
  function isFormDirty() {
    if (!profile) return false;
    const c = birthCities[val('birthCity')];
    const current = {
      date: val('birthDate'),
      time: $('unknownTime')?.checked ? '' : val('birthTime'),
      city: c ? c[0] + ' / ' + c[1] : val('placeName'),
      zone: c ? c[4] || 'Asia/Shanghai' : val('birthZone'),
      lat: c ? c[2] : Number(val('birthLat')),
      lon: c ? c[3] : Number(val('birthLon')),
      enabled: $('autoJoint').checked,
    };
    return (
      current.date !== profile.date ||
      current.time !== profile.time ||
      current.city !== profile.city ||
      current.zone !== profile.zone ||
      current.lat !== profile.lat ||
      current.lon !== profile.lon ||
      current.enabled !== profile.enabled
    );
  }
  function updateDirty() {
    const dirty = isFormDirty();
    $('buildSky').classList.toggle('isDirty', dirty);
    if (dirty) set('profileNotice', t().profile.unsaved);
    else if ($('profileNotice').textContent === t().profile.unsaved) set('profileNotice', '');
  }
  function syncUnknownTime(unknown, restore = false) {
    const timeEl = $('birthTime');
    if (unknown) {
      if (timeEl.value) savedTime = timeEl.value;
      timeEl.value = '';
      timeEl.disabled = true;
    } else {
      timeEl.disabled = false;
      if (restore && !timeEl.value && savedTime) timeEl.value = savedTime;
    }
  }
  function cityChanged() {
    const city = birthCities[val('birthCity')],
      manual = val('birthCity') === 'other';
    $('coordinates').hidden = !manual;
    for (const id of ['birthLat', 'birthLon', 'birthZone', 'placeName'])
      (($(id).disabled = !manual), ($(id).required = manual));
    set(
      'locationNote',
      city
        ? `${city[2]}°, ${city[3]}° · ${city[4] || 'Asia/Shanghai'}`
        : tr(
            '未列出的城市请选自定义，使用当地钟表时间与时区。|For other cities use custom coordinates, local clock time and time zone.',
          ),
    );
  }
  let cityCacheKey = '';
  function cities(force = false) {
    const select = $('birthCity');
    const search = $('citySearch');
    const query = search ? search.value.trim().toLowerCase() : '';
    const cacheKey = `${lang}:${query}`;
    if (search) search.placeholder = t().profile.citySearch;
    if (!force && cityCacheKey === cacheKey) return;
    cityCacheKey = cacheKey;
    const current = val('birthCity');
    const nodes = [new Option(tr('请选择城市|Choose city'), '')];
    const matches = [];
    if (query) {
      birthCities.forEach(([zh, en], i) => {
        if (zh.toLowerCase().includes(query) || en.toLowerCase().includes(query)) {
          matches.push(i);
          nodes.push(new Option(lang === 'zh' ? `${zh} · ${en}` : `${en} · ${zh}`, i));
        }
      });
      if (!matches.length) {
        const empty = new Option(tr('未找到匹配城市，可选下方自定义|No match — use custom below'), '');
        empty.disabled = true;
        nodes.push(empty);
      }
    } else {
      for (const [groupLabel, start, end] of cityGroups) {
        const group = document.createElement('optgroup');
        group.label = tr(groupLabel);
        for (let i = start; i < end; i++) {
          const [zh, en] = birthCities[i];
          group.append(new Option(lang === 'zh' ? `${zh} · ${en}` : `${en} · ${zh}`, i));
        }
        nodes.push(group);
      }
    }
    nodes.push(new Option(tr('其他城市 / 自定义坐标|Other / custom coordinates'), 'other'));
    select.replaceChildren(...nodes);
    const hasCurrent =
      current && Array.from(select.options).some((opt) => opt.value === current);
    if (hasCurrent) select.value = current;
    else if (query && matches.length === 1) select.value = String(matches[0]);
    else select.value = '';
    cityChanged();
  }
  function check(p) {
    if (
      !p ||
      typeof p.city !== 'string' ||
      !p.city.trim() ||
      p.city.length > 80 ||
      typeof p.date !== 'string' ||
      typeof p.time !== 'string' ||
      typeof p.zone !== 'string' ||
      p.zone.length > 80 ||
      typeof p.enabled !== 'boolean' ||
      !Number.isFinite(p.lat) ||
      !Number.isFinite(p.lon) ||
      Math.abs(p.lat) >= 90 ||
      Math.abs(p.lon) > 180
    )
      throw Error(tr('档案格式或坐标有误。|Invalid profile or coordinates.'));
    const clean = {
      date: p.date,
      time: p.time,
      city: p.city,
      zone: p.zone,
      lat: p.lat,
      lon: p.lon,
      enabled: p.enabled,
    };
    const c = ArcanaAstro.natal(clean);
    if (
      p.date < '1800-01-01' ||
      (p.time
        ? Date.parse(c.utc) > Date.now()
        : p.date > new Date(Date.now() + c.offsetMinutes * 60000).toISOString().slice(0, 10))
    )
      throw Error(
        tr('请填写 1800 年起至今的出生信息。|Enter a birth date from 1800 through today.'),
      );
    return [clean, c];
  }
  function fill() {
    const p = profile;
    if ($('citySearch')) $('citySearch').value = '';
    cities(true);
    $('birthDate').value = p?.date || '';
    $('birthTime').value = p?.time || '';
    savedTime = p?.time || '';
    const unknown = Boolean(p && !p.time);
    if ($('unknownTime')) $('unknownTime').checked = unknown;
    syncUnknownTime(unknown);
    $('autoJoint').checked = !!p?.enabled;
    const i = p
      ? birthCities.findIndex(
          (c) => c[2] === p.lat && c[3] === p.lon && (c[4] || 'Asia/Shanghai') === p.zone,
        )
      : -1;
    $('birthCity').value = p ? (i < 0 ? 'other' : String(i)) : '';
    for (const [field, k] of Object.entries({
      placeName: 'city',
      birthLat: 'lat',
      birthLon: 'lon',
      birthZone: 'zone',
    }))
      $(field).value = p?.[k] ?? '';
    cityChanged();
    $('buildSky').classList.remove('isDirty');
  }
  function report(e) {
    const en = {
      DATE: 'Invalid date.',
      TIME: 'Invalid time.',
      ZONE: 'Check the IANA time zone.',
      GAP: 'This local time does not exist due to a clock change.',
      OVERLAP: 'The clock repeated this time. Check the zone or leave the time blank.',
      COORDS: 'Check coordinates.',
      ENGINE: 'Local astronomy library unavailable.',
      HORIZON: 'Ascendant is undefined.',
    };
    set('profileNotice', lang === 'en' && en[e.code] ? en[e.code] : e.message);
  }
  function persist(p) {
    const [data, c] = check(p);
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch {
      throw Error(tr('无法使用本地存储，档案未保存。|Storage unavailable. Profile not saved.'));
    }
    profile = data;
    chart = c;
    active = 'Sun';
    use = fromTarot ? true : data.enabled;
    renderedChart = null;
    fill();
    render();
    set(
      'profileNotice',
      fromTarot
        ? tr(
            '已保存在本机并开启本次星盘联读，可返回塔罗直接抽牌。|Saved locally with chart reading enabled for your next draw.',
          )
        : tr('已保存在本机。设置用于下一次抽牌。|Saved locally. Applies from the next reading.'),
    );
    navigate('sky');
  }
  let navigate;
  let engine;
  function ensureEngine(){
    if(globalThis.Astronomy)return Promise.resolve();
    if(!engine)engine=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='./vendor/astronomy.browser.min.js';
      script.onload=()=>globalThis.Astronomy ? resolve() : script.onerror();
      script.onerror=()=>{
        engine=null;
        script.remove();
        reject(Error(tr('星盘组件加载失败，请重试。|Chart unavailable. Please retry.')));
      };
      document.head.append(script);
    });
    return engine;
  }
  async function init({ navigate: onNavigate, renderResults, cancelReading }) {
    navigate = onNavigate;
    ready = true;
    $('editBirth').onclick = () => navigate('profile', 'birth');
    $('question').addEventListener('input', preview);
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        await ensureEngine();
        [profile, chart] = check(JSON.parse(raw));
        use = profile.enabled;
      }
    } catch (e) {
      report(e);
    }
    fill();
    $('birthCity').onchange = () => {
      cityChanged();
      updateDirty();
    };
    if ($('citySearch'))
      $('citySearch').oninput = () => {
        cities();
        updateDirty();
      };
    if ($('unknownTime'))
      $('unknownTime').onchange = (e) => {
        syncUnknownTime(e.target.checked, true);
        if (!e.target.checked) $('birthTime').focus();
        updateDirty();
      };
    $('birthTime').addEventListener('input', () => {
      if ($('birthTime').value && $('unknownTime')?.checked) $('unknownTime').checked = false;
      updateDirty();
    });
    for (const id of ['birthDate', 'placeName', 'birthLat', 'birthLon', 'birthZone', 'autoJoint'])
      $(id).addEventListener('input', updateDirty);
    $('autoJoint').addEventListener('change', updateDirty);
    if (Intl.supportedValuesOf) {
      $('birthZone').addEventListener('focus', () => {
        $('iana').replaceChildren(...Intl.supportedValuesOf('timeZone').map((z) => new Option(z,z)));
      }, {once:true});
    }
    $('birthForm').onsubmit = async (e) => {
      e.preventDefault();
      const submit = $('buildSky');
      if (submit.disabled) return;
      submit.disabled = true;
      submit.setAttribute('aria-busy', 'true');
      set('profileNotice', tr('正在绘制星盘…|Preparing your chart…'));
      try {
        await ensureEngine();
        const c = birthCities[val('birthCity')];
        persist({
          date: val('birthDate'),
          time: $('unknownTime')?.checked ? '' : val('birthTime'),
          city: c ? c[0] + ' / ' + c[1] : val('placeName'),
          zone: c ? c[4] || 'Asia/Shanghai' : val('birthZone'),
          lat: c ? c[2] : Number(val('birthLat')),
          lon: c ? c[3] : Number(val('birthLon')),
          enabled: $('autoJoint').checked,
        });
      } catch (err) {
        report(err);
      } finally {
        submit.disabled = false;
        submit.removeAttribute('aria-busy');
      }
    };
    $('deleteSky').onclick = () => {
      if (
        !confirm(
          tr(
            '删除此站点的出生资料和星盘？已保存的日记含联读文字，需在日记内另行删除。|Delete your birth data and chart here? Saved reflections remain until you delete their journal entries.',
          ),
        )
      )
        return;
      try {
        localStorage.removeItem(key);
      } catch (e) {
        report(e);
        return;
      }
      profile = chart = null;
      $('chartResult').replaceChildren();
      pending = null;
      manual = '';
      active = 'Sun';
      use = false;
      fromTarot = false;
      renderedChart = null;
      if (state.session?.cosmic) {
        delete state.session.cosmic;
        delete state.session.ai;
        cancelReading();
      }
      fill();
      render();
      if (state.revealed) renderResults();
      set('profileNotice', tr('本地档案已删除。|Local profile deleted.'));
    };
    $('exportSky').onclick = () => {
      if (!profile) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(
        new Blob([JSON.stringify({ version: 1, profile }, null, 2)], { type: 'application/json' }),
      );
      a.download = 'arcana-profile.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    };
    $('importSky').onclick = () => $('skyFile').click();
    $('skyFile').onchange = async (e) => {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f) return;
      try {
        if (f.size > 12000) throw Error();
        const data = JSON.parse(await f.text());
        if (data.version !== 1) throw Error();
        await ensureEngine();
        check(data.profile);
        if (!profile || confirm(tr('用导入的资料替换当前档案？|Replace the current profile?')))
          persist(data.profile);
      } catch {
        set(
          'profileNotice',
          tr(
            '导入失败，请核对档案格式、出生时间、时区和本地存储。|Import failed. Check profile, time, zone and local storage.',
          ),
        );
      }
    };
    // Readers without a chart only need these sources on entering a birth
    // profile or opening a card's reference, never to shuffle or browse an album.
    $('birthPanel').addEventListener('focusin', ()=>{
      loadSources();
      ensureEngine().catch(()=>{});
    }, {once:true});
    render();
    $('birthPanel').removeAttribute('aria-busy');
    $('editBirth').disabled = false;
  }
  let sourcesStarted = false;
  function loadSources() {
    if (sourcesStarted) return sourcesPromise;
    sourcesStarted = true;
    const load = async (path) => {
      const res = await fetch('./data/' + path + '.json', { credentials: 'omit' });
      if (!res.ok) throw Error(path);
      return res.json();
    };
    load('classics')
      .then((data) => {
        if (
          data.schema !== 1 ||
          Object.keys(data.cards).length !== 56 ||
          Object.keys(data.aspects).length !== 5
        )
          return;
        classics = data;
        reference();
        if (state.view === 'sky') drawChart();
      })
      .catch(() => {}); // Optional bibliography: keep the core reading usable offline.
    sourcesPromise = Promise.all([load('book-t'), load('joint')])
      .then(([b, r]) => {
        if (
          b.cards.length !== 78 ||
          b.cards.some((c, i) => c.id !== i || !c.meaning?.zh || !c.attribution?.en)
        )
          throw Error('Book T');
        book = b;
        rules = r;
        tools();
        reference();
        return true;
      })
      .catch(() => {
        failed = true;
        reference();
        tools();
        return false;
      });
    return sourcesPromise;
  }
  let sourcesPromise = Promise.resolve(false);
  // Pending choices are not profile preferences. Freeze them only for this draw.
  let manual = '',
    pending = null;
  function preview() {
    const select = $('jointFocus');
    if (!select || !rules) return;
    const drawing = Boolean(state.session && !state.revealed);
    const guess = resolveTopic({
      topic: state.topic,
      plan: state.plan,
      question: $('question').value,
    });
    select.options[0].textContent = tr('自动 · |Auto · ') + rules.rules[guess].title[lang];
    const c = drawing ? pending?.chart || chart : chart,
      rule = rules.rules[(drawing ? pending?.topic : manual) || guess];
    const bodies = rule.bodies.filter((b) => b in pos(c) && !c.uncertain.includes(b));
    const names = bodies.map(label).concat(c.timeKnown ? rule.houses.map(houseText) : []);
    set('jointPreview', tr('优先参考：|Priority: ') + names.join(' · '));
  }
  function start() {
    pending = use && book && chart ? { chart, topic: manual || resolveTopic(state.session) } : null;
  }
  function tools() {
    if (!ready) return;
    const box = $('jointTools');
    if (!chart) {
      box.innerHTML = `<button type="button" class="ghost">☽ ${tr('添加星盘，开启联读|Add your chart')} ↗</button>`;
      box.firstChild.onclick = () => {
        fromTarot = true;
        navigate('profile', 'birth');
      };
      return;
    }
    const drawing = Boolean(state.session && !state.revealed);
    const revealed = Boolean(state.session && state.revealed);
    const on = drawing ? !!pending : !!book && use;
    const hint = failed
      ? tr('联读数据暂不可用，请刷新重试。|Chart unavailable. Refresh to retry.')
      : !book
        ? tr('正在加载联读数据…|Loading…')
        : revealed
          ? tr('切换后实时更新本次联读|Updates this reading immediately')
          : tr('仅影响本次抽牌|This draw only');
    box.innerHTML = `<div class="orbitControl"><label class="toggleLine"><span><strong>☽ ${tr('星盘联读|Chart reading')}</strong><small>${hint}</small></span><input type="checkbox" role="switch" id="jointToggle" ${on ? 'checked' : ''} ${!book ? 'disabled' : ''}></label>
 <div class="orbitProfileBar"><span class="orbitSummary" title="${esc(profile.city)}">${esc(chartSummary(chart))}</span><button type="button" class="orbitEdit">${tr('编辑星盘|Edit chart')} ↗</button></div>
 <div id="orbitSettings" ${on ? '' : 'hidden'}><label for="jointFocus">${tr('解读方向|Reading focus')}</label><select id="jointFocus"><option value=""></option></select><small id="jointPreview"></small>
 ${(drawing ? pending?.chart || chart : chart).timeKnown ? '' : `<small>${tr('时间未知，仅参考当天未换座的星体。|Time unknown. Only stable signs are used.')}</small>`}</div></div>`;
    box.querySelector('.orbitEdit').onclick = () => {
      fromTarot = true;
      navigate('profile', 'birth');
    };
    if (!rules) return;
    for (const [k, v] of Object.entries(rules.rules))
      $('jointFocus').add(new Option(v.title[lang], k));
    $('jointFocus').value = drawing ? pending?.topic || '' : manual;
    $('jointFocus').onchange = (e) => {
      manual = e.target.value;
      if (drawing) start();
      else if (revealed && use) {
        attachToReading(true).then(() => renderResults());
        return;
      }
      preview();
    };
    $('jointToggle').onchange = (e) => {
      use = e.target.checked;
      $('orbitSettings').hidden = !use;
      if (drawing) start();
      else if (revealed) {
        attachToReading(use).then(() => renderResults());
        return;
      }
      preview();
    };
    preview();
  }
  function render() {
    if (!ready) return;
    if (profile) loadSources();
    document.querySelectorAll('[data-sky]').forEach((el) => (el.textContent = t().profile[el.dataset.sky]));
    cities();
    $('deleteSky').disabled = $('exportSky').disabled = !profile;
    tools();
    reference();
    if (state.view === 'sky') drawChart();
  }
  function wheel(c) {
    const ordered = Object.entries(pos(c)).sort((a, b) => a[1] - b[1]);
    const xy = (deg, r) => {
      const a = ((180 + (c.asc ?? 0) - deg) * Math.PI) / 180;
      return [220 + r * Math.cos(a), 220 + r * Math.sin(a)];
    };
    const circle = (r, cls) => `<circle class="${cls}" cx="220" cy="220" r="${r}" fill="none"/>`;
    const line = ([x, y], [u, v], cls, extra = '') =>
      `<path class="${cls}" d="M${x} ${y}L${u} ${v}"${extra}/>`;
    const text = ([x, y], s, cls, size) =>
      `<text class="${cls}" x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="${size}">${s}</text>`;
    let svg =
      circle(212, 'wheelRing outer') +
      circle(178, 'wheelRing mid') +
      circle(106, 'wheelRing inner') +
      circle(80, 'wheelRing core');
    for (let k = 0; k < 72; k++)
      svg += line(
        xy(k * 5, 178),
        xy(k * 5, k % 6 === 0 ? 212 : 183),
        k % 6 === 0 ? 'wheelTick major' : 'wheelTick',
      );
    for (let k = 0; k < 12; k++) {
      svg += text(xy(k * 30 + 15, 195), glyphs[k] + '︎', 'wheelSign', 19);
      svg += line(xy(k * 30, 81), xy(k * 30, 178), 'wheelSpoke');
      if (c.timeKnown) svg += text(xy(c.houses[k] + 15, 93), k + 1, 'wheelHouse', 13);
    }
    if (c.timeKnown)
      for (const a of c.aspects) {
        const hit = [a.a, a.b].includes(active);
        svg += line(
          xy(c.planets[a.a], 80),
          xy(c.planets[a.b], 80),
          `aspectLine${hit ? ' active' : ''}`,
          ` data-aspect-a="${a.a}" data-aspect-b="${a.b}"`,
        );
      }
    // Keep longitude ticks exact; spread nearby labels and link them to the ticks.
    const placed = [];
    for (const [b, d] of ordered) {
      let p = d;
      for (let k = 1; placed.some((v) => span(p, v) < 13.6); k++)
        p = d + Math.ceil(k / 2) * (k % 2 ? 14 : -14);
      placed.push(p);
      const [x, y] = xy(p, 141),
        on = b === active;
      svg +=
        line(xy(d, 176), [x, y], 'planetLeader') +
        `<g class="planetNode" role="button" tabindex="0" data-planet="${b}" aria-label="${label(b)}" aria-pressed="${on}"><circle cx="${x}" cy="${y}" r="16"/>${text([x, y], points[b][0], 'planetGlyph', b === 'MC' ? 13 : 21)}</g>`;
    }
    return `<svg viewBox="0 0 440 440" aria-label="${tr('本命星盘|Natal wheel')}">${svg}</svg>`;
  }
  // Editorial prompts. Keep Kenner's modern planets separate from Book T elements.
  const modernPlanets = { 0: 'Uranus', 12: 'Neptune', 20: 'Pluto' };
  const signCards = [4, 5, 6, 7, 8, 9, 11, 13, 14, 15, 17, 18];
  const solarQuestions = [
    '把热情变成第一步时，哪条规则能帮你坚持？|What ground rule could turn initial enthusiasm into steady action?',
    '哪些传统让你更自在，哪些需要重新选择？|Which traditions help you feel at home, and which would you reconsider?',
    '面对几个有趣的选择，哪一个最能表达你的价值观？|Which of the intriguing options best expresses your values?',
    '你愿意为哪份归属感主动掌舵？|What sense of belonging would you actively steer toward?',
    '怎样让自己的光彩也给别人留出空间？|How can you shine while leaving space for others?',
    '独处时磨炼的哪项本领，现在可以让人看见？|Which skill developed in private are you ready to share?',
    '为了公平地做决定，你需要说出哪个真实偏好？|Which preference needs a voice for the decision to be fair?',
    '放下哪种旧身份，能让你更自在地表达自己？|Which old role could you release to express yourself more freely?',
    '怎样把远大的愿景调成今天能坚持的节奏？|What pace would make a big aspiration sustainable today?',
    '如果暂时拿掉头衔，你仍为哪件事感到自豪？|Without a title, what would you still be proud of?',
    '你的独特想法可以为哪个共同目标添一点光？|Which shared goal could benefit from your distinctive idea?',
    '哪些感受可以先保留，哪些猜测需要事实来照亮？|Which feelings need space, and which assumptions need daylight?',
  ];
  const aspectPrompts = {
    0: '两者可能同时出现。分开说说各自需要什么。|They may surface together. Name each need separately.',
    60: '找一个小机会，让其中一项支持另一项。|Look for a small opening to let one support the other.',
    90: '若两者争夺精力，今天先给哪一项留时间？|If they compete, which deserves time first today?',
    120: '两者配合顺畅时，你容易忽略哪项长处？|When they work smoothly, which strength might you overlook?',
    180: '试着分别站在两端思考，再找一个双方都能接受的安排。|Consider each side in turn. What arrangement makes space for both?',
  };
  const arroyoSource =
    'Stephen Arroyo · Chart Interpretation Handbook · ch. 5, 7–8 · PDF 28–29, 65–66, 71–72';
  const kennerSource = 'Corrine Kenner · Tarot and Astrology · Overview · PDF 11–13';
  const wordFor = (l) => (s) => s.split('|')[l === 'zh' ? 0 : 1];
  function solarPair(c, l) {
    if (c.uncertain.includes('Sun')) return null;
    const i = sign(c.planets.Sun),
      id = signCards[i],
      w = wordFor(l);
    if (!cards[19] || !cards[id]) return null;
    const pair = [19, id].map((k) => cards[k][l]).join(' × ');
    return {
      id,
      text:
        (l === 'zh' ? '太阳落在' + w(zodiac[i]) + '座' : 'Sun in ' + w(zodiac[i])) +
        ' · ' +
        pair +
        (l === 'zh' ? '。 ' : '. ') +
        w(solarQuestions[i]),
    };
  }
  function natalLines(c, b, l) {
    if (c.uncertain.includes(b) || !(b in c.planets)) return [];
    const w = wordFor(l),
      zh = l === 'zh',
      d = c.planets[b],
      h = house(c, d);
    const area = h ? w(domains[h - 1]) : '';
    const theme = w(points[b][2]),
      style = w(styles[sign(d)]);
    const lines = [
      zh
        ? `谈到「${theme}」，可以试试${style}。${h ? '回想最近与「' + area + '」有关的一件事，这样做会改变什么？' : ''}`
        : `Explore ${theme.toLowerCase()} by ${style}.${h ? ' How might this change a recent situation involving ' + area + '?' : ''}`,
    ];
    if (!c.timeKnown) return lines;
    const a = c.aspects.find((x) => (x.a === b || x.b === b) && aspectPrompts[x.angle]);
    if (a) {
      const other = a.a === b ? a.b : a.a;
      lines.push(
        [w(points[b][1]), w(aspects[a.angle]), w(points[other][1])].join(' · ') +
          ' (' +
          w('偏差 |orb ') +
          a.orb.toFixed(1) +
          '°) — ' +
          theme +
          ' × ' +
          w(points[other][2]) +
          ' · ' +
          w(aspectPrompts[a.angle]),
      );
    }
    return lines;
  }
  function profileReading(c, b) {
    const pair = solarPair(c, lang),
      lines = natalLines(c, b, lang);
    const parts = lines.length
      ? '<h3>' +
        tr('本命解读|Natal reflection') +
        '</h3>' +
        lines.map((v) => '<p>' + esc(v) + '</p>').join('') +
        '<p class="fine">' +
        esc(arroyoSource) +
        '</p>'
      : '';
    return (
      parts +
      (pair
        ? '<h3>' +
          tr('太阳星座双牌 · 固定参照|Sun sign pair · fixed reference') +
          '</h3><p>' +
          esc(pair.text) +
          '</p><p class="fine">' +
          esc(kennerSource) +
          '</p>'
        : '') +
      '<p class="fine">' +
      tr(
        'ARCANA 依据书中方法编写反思问题。双牌不参与抽牌。|Prompts written by ARCANA. Reference cards do not affect the draw.',
      ) +
      '</p>'
    );
  }
  function jointLens(c, r, ranked, pick, l, cardsText) {
    const zh = l === 'zh',
      w = wordFor(l),
      pair = solarPair(c, l),
      out = [];
    const anchor = ranked.find((v) => v.body in c.planets);
    if (anchor) {
      const { body, d } = anchor;
      out.push(
        w(points[body][1]) + ' · ' + w(zodiac[sign(d)]),
        ...natalLines(c, body, l),
        arroyoSource,
      );
      // ARCANA extends the Sun exercise to the topic planet, without drawing extra cards.
      const significator = book.cards.find((x) => x.kind === 'major' && x.planet === body);
      if (body !== 'Sun' && significator) {
        const a = cards[significator.id],
          b = cards[signCards[sign(d)]];
        const guide = (key) => key[zh ? 'zup' : 'up'];
        const ref = a[l] + ' × ' + b[l];
        const actual = cardsText[anchor.links[0]?.i ?? pick];
        out.push(
          zh
            ? `ARCANA 延伸 · ${ref}（固定参照）。把「${guide(a)}」放在「${guide(b)}」的背景下，再看「${actual}」。这张牌支持你的惯常做法，还是提示你试一种不同的方式？`
            : `ARCANA extension · ${ref} (fixed pair). Read “${guide(a)}” through “${guide(b)}”. Does “${actual}” support your usual approach or suggest a different one?`,
        );
      }
    }
    const modern = r.picks
      .map((p, i) => ({ i, b: modernPlanets[p.id] }))
      .find((x) => x.b && !c.uncertain.includes(x.b));
    if (modern) {
      const { i, b } = modern;
      out.push(
        'Kenner · ' +
          cards[r.picks[i].id][l] +
          ' ↔ ' +
          w(points[b][1]) +
          ' · ' +
          w(zodiac[sign(c.planets[b])]) +
          ' — ' +
          w(points[b][3]) +
          w('（独立于 Book T 的元素对应）| (separate from Book T elements)'),
      );
    }
    if (pair) {
      const match = r.picks.findIndex((p) => p.id === pair.id || p.id === 19);
      const focus = cardsText[match < 0 ? pick : match];
      out.push(w('太阳星座双牌（固定参照）|Sun sign pair (fixed reference)') + ' · ' + pair.text);
      out.push(
        match >= 0
          ? w(
              '本次也抽到参照牌。按实际牌位和方向再看一次，重复出现不增加预测效力。|A reference card recurs. Read it in its drawn position and orientation, without extra predictive weight.',
            )
          : w(
              '对照这组双牌，下面的牌位给出了相近的方向，还是提醒你留意另一面？|Does this position echo the pair or bring out a contrasting perspective?',
            ),
      );
      out.push(focus);
    }
    if (pair || modern || anchor) out.push(kennerSource);
    return out;
  }
  function renderPlanetDetail(c) {
    const positions = pos(c);
    if (!(active in positions)) active = 'Sun';
    const d = positions[active],
      idx = sign(d),
      h = house(c, d),
      variable = c.uncertain.includes(active);
    const detail = $('skyDetail');
    if (!detail) return;
    detail.innerHTML = `<h3>${label(active)} · ${variable ? tr('当日换座|Changes sign that day') : signName(d)} ${c.timeKnown ? (d % 30).toFixed(2) + '°' : ''} ${h ? ' · ' + houseText(h) : ''}</h3><p>${tr(points[active][3])}</p><p>${variable ? tr('无法可靠判断星座，请补充准确时间。|Add a reliable time to identify this sign.') : signName(d) + ' · ' + tr(styles[idx])}</p>${h ? `<p class="fine">${houseText(h)} · ${tr(domains[h - 1])}</p>` : ''}`;
    detail.insertAdjacentHTML('beforeend', profileReading(c, active));
  }
  function updatePlanetSelection(c) {
    const box = $('chartResult');
    box.querySelectorAll('[data-planet]').forEach((el) => {
      const on = el.dataset.planet === active;
      el.setAttribute('aria-pressed', String(on));
      if (el.classList.contains('chip')) el.classList.toggle('active', on);
    });
    box.querySelectorAll('[data-aspect-a]').forEach((el) => {
      const hit = el.dataset.aspectA === active || el.dataset.aspectB === active;
      el.classList.toggle('active', hit);
    });
    renderPlanetDetail(c);
  }
  function goTarotWithChart() {
    if (!state.session || state.revealed) use = true;
    fromTarot = false;
    navigate('read');
    tools();
    $('readView').scrollIntoView({ block: 'start' });
  }
  function drawChart() {
    const box = $('chartResult');
    set('editBirth',chart ? tr('修改出生信息|Edit birth details') : tr('填写出生信息|Add birth details'));
    $('editBirth').className=chart?'ghost':'primary';
    if (!chart) {
      renderedChart = null;
      box.innerHTML = `<div class="skyEmpty"><div class="orb" aria-hidden="true">☽</div><p>${tr('输入出生信息，查看属于你的星盘。|Add your birth details to see your chart.')}</p><p class="fine">${tr('时间未知时以当地正午估算，不显示上升、天顶、宫位与相位。|Unknown time? Noon estimates omit angles, houses and aspects.')}</p></div>`;
      return;
    }
    if (
      renderedChart === chart &&
      renderedLang === lang &&
      renderedClassics === Boolean(classics) &&
      $('skyDetail')
    ) {
      updatePlanetSelection(chart);
      const topBtn = $('toTarotTop');
      if (topBtn) {
        topBtn.className = fromTarot ? 'primary' : 'ghost';
        topBtn.textContent =
          (fromTarot
            ? tr('返回塔罗开始星盘联读|Back to tarot with chart')
            : tr('带着星盘去抽牌|Draw tarot with chart')) + ' ↗';
      }
      return;
    }
    const c = chart,
      positions = pos(c),
      list = Object.keys(positions);
    const big = ['Sun', 'Moon', 'ASC']
      .filter((b) => list.includes(b))
      .map(
        (b) =>
          `<button type="button" data-planet="${b}" aria-pressed="${active === b}"><b>${c.uncertain.includes(b) ? '◇' : glyphs[sign(positions[b])] + '︎'}</b>${label(b)} · ${c.uncertain.includes(b) ? tr('跨星座|Variable') : signName(positions[b])}<small>${tr(points[b][2])}</small></button>`,
      )
      .join('');
    const aspectsList = c.aspects
      .map(
        (a) =>
          `<li data-aspect-a="${a.a}" data-aspect-b="${a.b}" class="${[a.a, a.b].includes(active) ? 'active' : ''}">${label(a.a)} · ${tr(aspects[a.angle])} · ${label(a.b)} (${a.angle}° ± ${a.orb.toFixed(1)}°)${classics ? `<details><summary>${tr('相位释义|Aspect notes')}</summary>${esc(classics.aspects[a.angle].summary[lang])} · Zadkiel ${pageLink('zadkiel', classics.aspects[a.angle].pdf_pages[0])}<p>ARCANA · ${esc(classics.aspects[a.angle].arcana_prompt[lang])}</p></details>` : ''}</li>`,
      )
      .join('');
    const axes = c.timeKnown
      ? `<details><summary>${tr('十二宫与主要相位|Houses & major aspects')}</summary><ol>${c.houses.map((d, i) => `<li>${signName(d)} · ${tr(domains[i])}</li>`).join('')}</ol><ul>${aspectsList}</ul></details>`
      : '';
    const info = c.timeKnown
      ? tr(
          '整宫制 · 点击星体查看含义并高亮相关相位。连线指向实际黄经。|Whole-sign houses · Select a body to inspect and highlight its aspects.',
        )
      : tr(
          '时间未知 · 当地正午估算。隐藏宫位、上升、天顶和相位；当日换座星体不用于联读。|Time unknown · Local noon estimate. No houses, angles or aspects. Sign-changing bodies are excluded from readings.',
        );
    const topLabel = fromTarot
      ? tr('返回塔罗开始星盘联读|Back to tarot with chart')
      : tr('带着星盘去抽牌|Draw tarot with chart');
    box.innerHTML = `<div class="skyReturnBar"><p class="fine">${esc(profile.city)} · ${esc(profile.zone)} · ${esc(profile.date)} ${esc(profile.time || tr('时间未知|No time'))}</p><button id="toTarotTop" type="button" class="${fromTarot ? 'primary' : 'ghost'}">${topLabel} ↗</button></div><div class="bigThree">${big}</div><p class="fine">${info}</p>${wheel(c)}<div class="skyBodies">${list.map((b) => `<button type="button" class="chip ${b === active ? 'active' : ''}" data-planet="${b}" aria-pressed="${active === b}">${label(b)}</button>`).join('')}</div><div id="skyDetail" aria-live="polite"></div>${axes}<p class="fine">${tr('天体位置由 Astronomy Engine 在本机计算。星座、宫位及牌义为象征性解读，并非科学预测。|Positions calculated locally with Astronomy Engine. Interpretations are symbolic, not scientific forecasts.')}</p><button id="toTarot" type="button" class="ghost">${tr('前往塔罗|Go to tarot')} ↗</button>`;
    renderedChart = c;
    renderedLang = lang;
    renderedClassics = Boolean(classics);
    renderPlanetDetail(c);
    box.querySelectorAll('[data-planet]').forEach((el) => {
      el.onclick = () => {
        active = el.dataset.planet;
        updatePlanetSelection(c);
      };
      if (el.tagName.toLowerCase() === 'g')
        el.onkeydown = (e) => {
          if (['Enter', ' '].includes(e.key)) {
            e.preventDefault();
            el.onclick();
          }
        };
    });
    $('toTarotTop').onclick = goTarotWithChart;
    $('toTarot').onclick = goTarotWithChart;
  }
  function sourceText(row) {
    const pages = [row.pdf_page, row.meaning_page, row.sphere_page].filter(Boolean);
    return `${row.section} · PDF ${[...new Set(pages)].join(' / ')}`;
  }
  // Historical alternatives are display-only: never add them to Book T match scores.
  let classics = null;
  function pageLink(key, page) {
    const src = classics.sources[key];
    return `<a href="${esc(src.url)}#page=${page}" target="_blank" rel="noopener noreferrer" style="color:var(--gold)">PDF ${page} ↗</a>`;
  }
  function historical(row) {
    if (!classics) return '';
    const alt = classics.cards[row.id];
    const comparison = alt
      ? `<h3>PAPUS · ${esc(alt.attribution[lang])}</h3><p>${esc(classics.method[lang])}</p>`
      : '';
    const refs = Object.values(classics.sources)
      .map(
        (b) =>
          `<p><b>${esc(b.author)} · ${b.year}</b><br>${esc(b.title)}<br>${esc(b.chapter)} · <a href="${esc(b.url)}" target="_blank" rel="noopener noreferrer">${tr('查阅原书|View source')} ↗</a></p>`,
      )
      .join('');
    const aspectsHtml = Object.values(classics.aspects)
      .map(
        (a) =>
          `<p><b>${tr(aspects[a.angle])} · ${a.angle}°</b> — ${esc(a.summary[lang])}<br>ARCANA · ${esc(a.arcana_prompt[lang])}</p>`,
      )
      .join('');
    return `<details id="classicNotes"><summary>${tr('历史对读与相位释义|Historic sources & aspects')}</summary>${comparison}${refs}<p class="fine">${tr('历史象征，不作吉凶预言。反思问题由 ARCANA 编写。|Historical symbolism, not predictions. Reflection prompts by ARCANA.')}</p>${aspectsHtml}</details>`;
  }
  function reference() {
    if (state.view !== 'guide' || $('reference').hidden) return;
    loadSources();
    if (failed)
      return set(
        'bookInfo',
        tr('占星知识库未加载，塔罗仍可使用。|Astrology data unavailable. Tarot still works.'),
      );
    if (!book) return;
    const row = book.cards[Number($('lookup').value) || 0];
    const comparisons = [
      tr('Book T 以牌名对应力量与狮子座、正义与天秤座；不同版本的牌序可能不同。|Book T links Strength to Leo and Justice to Libra by name. Numbering varies by edition.'),
      tr('宫廷牌按牌名对照：侍从对应公主，骑士对应骑马的王，王后对应后，国王对应战车王子。按阶位对照时，骑士与国王的归属会交换。|By title, Page maps to Princess, Knight to mounted King, Queen to Queen, and King to chariot Prince. Rank-based mappings swap Knight and King.'),
      tr('数字牌二至十对应黄道的 36 个十度区。王牌和宫廷牌的天区不等于生日范围。|Twos through Tens span the 36 decans. Ace and court sectors are not birthday ranges.'),
      tr('Book T 还会参考邻牌与元素关系。元素强弱不等同于韦特牌的正逆位。|Book T considers adjacent cards and elements. Elemental strength is distinct from Waite reversals.'),
    ];
    let modern = '';
    if (row.kind === 'major') {
      const body = modernPlanets[row.id] || row.planet;
      const symbol = body ? label(body) : tr(zodiac[signCards.indexOf(row.id)]);
      modern = `<section><h3>Kenner · ${esc(symbol)}</h3><p>${modernPlanets[row.id]
        ? tr('现代占星以行星对照此牌，Book T 则保留元素对应。|The modern planetary reading differs from the elemental attribution in Book T.')
        : tr('现代占星对照与 Book T 一致。|The modern correspondence agrees with Book T.')}</p></section>`;
    }
    $('bookInfo').innerHTML = `
      <div class="refDivider">${tr('占星对应|Astrological correspondences')}</div>
      <div class="refSystems"><section><h3>Book T · ${esc(row.attribution[lang])}</h3><p>${esc(row.meaning[lang])}</p></section>${modern}</div>
      <details><summary>${tr('来源与体系差异|Sources & system differences')}</summary>
        <p>A. E. Waite · The Pictorial Key to the Tarot<br>The Golden Dawn · Book T<br>Corrine Kenner · Tarot and Astrology</p>
        ${comparisons.map((line) => `<p>${esc(line)}</p>`).join('')}
      </details>${historical(row)}`;
  }
  function resolveTopic(r) {
    const text = r.question
      .trim()
      .replace(/男朋友|女朋友/g, '恋爱')
      .replace(/boyfriend|girlfriend/gi, 'partner');
    return (
      rules.priority.find((k) => new RegExp(rules.rules[k].pattern, 'i').test(text)) ||
      rules.planFallback[r.plan] ||
      rules.topicFallback[r.topic]
    );
  }
  function correspondence(row, body, d, exact) {
    if (row.planet === body) return 'planet';
    if (row.range && exact && ['decan', 'court'].includes(row.kind) && row.role !== 'Princess') {
      const r = row.range,
        at = (s, n) => zodiac.findIndex((z) => z.split('|')[1] === s) * 30 + n;
      const start = at(r.startSign, r.startDegree),
        end = at(r.endSign, r.endDegree);
      if ((d - start + 360) % 360 < (end - start + 360) % 360) return 'range';
    }
    if (row.sign === zodiac[sign(d)].split('|')[1]) return 'sign';
    return '';
  }
  function closestTransit(rule, bodies, c, when) {
    if (!c.timeKnown) return null;
    const now = ArcanaAstro.transit(when);
    let best = null;
    for (const moving of rule.bodies.filter((b) => b in now))
      for (const { body, d } of bodies) {
        for (const angle of rules.transitAngles) {
          const orb = Math.abs(span(now[moving], d) - angle);
          if (orb <= rules.maxTransitOrb && (!best || best.orb > orb))
            best = { moving, body, angle, orb };
        }
      }
    return best;
  }
  // Evaluate only at reveal. The journal keeps bilingual prose, never the birth record.
  function compose(r, c, when) {
    const key = pending.topic,
      rule = rules.rules[key],
      values = pos(c);
    const ranked = rule.bodies
      .filter((b) => b in values && !c.uncertain.includes(b))
      .map((body) => {
        const d = values[body],
          h = house(c, d);
        const links = r.picks
          .map((p, i) => ({ i, kind: correspondence(book.cards[p.id], body, d, c.timeKnown) }))
          .filter((v) => v.kind);
        return { body, d, h, links, score: links.length * 3 + Number(rule.houses.includes(h)) };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, rules.maxBodies);
    const transit = closestTransit(rule, ranked, c, when);
    const links = ranked
      .flatMap((p) => p.links.map((link) => ({ ...link, body: p.body })))
      .slice(0, 2);
    const pick = links[0]?.i ?? 0,
      row = book.cards[r.picks[pick].id];
    function language(l) {
      const zh = l === 'zh',
        word = (s) => s.split('|')[zh ? 0 : 1],
        planet = (b) => word(points[b][1]),
        z = (d) => word(zodiac[sign(d)]),
        home = (h) => (zh ? `第${h}宫` : `House ${h}`);
      const placements = ranked.map(
        ({ body, d, h }) =>
          `${planet(body)} · ${z(d)}${h ? ' · ' + home(h) : ''} — ${word(points[body][2])}：${word(styles[sign(d)])}`,
      );
      if (c.timeKnown)
        placements.push(
          rule.houses
            .map((h) => `${home(h)} (${word(domains[h - 1])}) · ${z(c.houses[h - 1])}`)
            .join(' / '),
        );
      else
        placements.push(
          word(
            '当地正午估算，仅参考当天未换座的星体。|Local noon estimates, excluding bodies that changed signs.',
          ),
        );
      if (transit) {
        const { moving, body, angle, orb } = transit;
        placements.push(
          `${word('抽牌时行运|Transit at reading')} · ${planet(moving)} ${word(aspects[angle])} ${word('本命|natal')} ${planet(body)} · ${angle}° · ${word('容许差|orb')} ${orb.toFixed(1)}°`,
        );
      }
      const cardsText = r.picks.map((p, i) => {
        const card = cards[p.id],
          kw =
            p.rev === null
              ? verdictIn(p.id, l)
              : card[zh ? (p.rev ? 'zrev' : 'zup') : p.rev ? 'rev' : 'up'];
        return `${word(plans[r.plan][3 + i])} · ${card[l]} — ${kw}`;
      });
      const matches = links.map(
        ({ i, kind, body }) =>
          `${cards[r.picks[i].id][l]} ↔ ${planet(body)} · ${word({ planet: '同一行星|same planet', range: '黄经落在对应区间|in the associated sector', sign: '同一星座|same sign' }[kind])}`,
      );
      const bridge = [
        `Book T · ${row[l]} · ${row.attribution[l]} — ${row.meaning[l]} (${sourceText(row)})`,
        ...matches,
      ];
      if (!matches.length)
        bridge.push(
          word(
            '结合议题主星与牌面象征，从本命习惯切入理解此牌。|Read this card alongside your topic planets as a personal lens.',
          ),
        );
      if (ranked.length) {
        const b = links[0]?.body || ranked[0].body;
        bridge.push(
          zh
            ? `把「${cardsText[pick]}」和${planet(b)}关注的「${word(points[b][2])}」放在一起：${rule.focus[l]}`
            : `Consider “${cardsText[pick]}” alongside ${planet(b)} (${word(points[b][2])}). ${rule.focus[l]}`,
        );
      }
      const lens = jointLens(c, r, ranked, pick, l, cardsText);
      if (classics) {
        const minor =
          classics.cards[row.id] || r.picks.map((p) => classics.cards[p.id]).find(Boolean);
        if (minor) {
          const parallel = book.cards[minor.id];
          lens.push(
            `${minor[l]} · Book T: ${parallel.attribution[l]} / Papus: ${minor.attribution[l]} (XVI · PDF ${minor.pdf_page})`,
            classics.method[l],
          );
        }
        if (transit) {
          const a = classics.aspects[transit.angle];
          lens.push(`Zadkiel · ${a.summary[l]} (PDF ${a.pdf_pages.join(', ')})`);
          placements[placements.length - 1] += ` — ARCANA · ${a.arcana_prompt[l]}`;
        }
      }
      const main = ranked.find((x) => x.body === links[0]?.body) || ranked[0];
      const card = r.picks[pick],
        cardName = cards[card.id][l],
        slot = word(plans[r.plan][3 + pick]);
      const keyword =
        card.rev === null
          ? verdictIn(card.id, l)
          : cards[card.id][zh ? (card.rev ? 'zrev' : 'zup') : card.rev ? 'rev' : 'up'];
      const why = word(
        {
          planet: '行星对应|Shared planet',
          range: '黄经落在牌面区间|Within the card’s sector',
          sign: '星座对应|Shared sign',
        }[links[0]?.kind] || '星盘视角|Natal chart lens',
      );
      const anchor = main
        ? `${planet(main.body)} · ${z(main.d)}${main.h ? ' · ' + home(main.h) : ''}`
        : word('仅参考主题|Theme only');
      const mode = main ? word(styles[sign(main.d)]) : '';
      const quality = main ? word(points[main.body][2]) : '';
      const lead =
        card.rev === null
          ? keyword
          : zh
            ? `在「${slot}」的位置，${cardName}${card.rev ? '逆位' : ''}提醒你留意${keyword}。`
            : `${cardName}${card.rev ? ' reversed' : ''} in “${slot}” brings ${keyword} into focus.`;
      const link = main
        ? zh
          ? `本命${planet(main.body)}落在${z(main.d)}座。谈到${quality}，你可以试着${mode}。`
          : `Consider ${planet(main.body)} as a lens on ${quality.toLowerCase()}: try ${mode}.`
        : '';
      const summary = {
        pick,
        slot,
        anchor,
        why,
        lead,
        link,
        focus: rule.focus[l],
        estimated: !c.timeKnown,
      };
      return {
        theme: rule.title[l],
        summary,
        sections: [cardsText, placements, bridge, ...(lens.length ? [lens] : []), [rule.step[l]]],
      };
    }
    return { zh: language('zh'), en: language('en') };
  }
  function capture() {
    if (pending && state.session) {
      try {
        state.session.cosmic = compose(getReading(), pending.chart, new Date());
      } catch (err) {
        console.warn('Chart reflection unavailable', err.code);
      }
    }
    tools();
  }
  function spotlight(r) {
    const data = r.cosmic?.[lang];
    if (!data) return '';
    const m = data.summary;
    const p = m && r.picks[m.pick];
    const cardLabel = p ? `${name(cards[p.id])}${p.rev ? ' · ' + t().reversed : ''}` : '';
    const pairLine = p
      ? `<div class="cosmicPair"><span>${esc(m.slot)} · ${esc(cardLabel)}</span><b>↔</b><span>${esc(m.anchor)}</span></div>`
      : '';
    return `<div class="cosmicSpotlight">
      <div class="cosmicHead"><span>☽ ${tr('星盘联读|Chart reading')} · ${esc(data.theme)}</span>${m?.why ? `<em>${esc(m.why)}</em>` : ''}</div>
      ${pairLine}
      ${m ? `<p class="cosmicLead">${esc(m.lead)} ${esc(m.link)}</p>` : ''}
      <button type="button" class="cosmicMore" data-open-notes>${tr('查看完整星盘联读与行运依据|View full chart & transit notes')} →</button>
    </div>`;
  }
  function reflection(r) {
    const data = r.cosmic?.[lang];
    if (!data) return '';
    const { sections: s, summary: m } = data;
    const fold = (title, lines) =>
      `<details><summary>${tr(title)}</summary>${lines.map((v) => `<p${v === kennerSource || v === arroyoSource ? ' class="fine"' : ''}>${esc(v)}</p>`).join('')}</details>`;
    const p = m && r.picks[m.pick];
    const head = p
      ? `<div class="orbitLead">${portrait(p)}<div><small>${esc(m.slot)} · ${esc(m.why)}</small><h3>${esc(name(cards[p.id]))}${p.rev ? ` <small>${t().reversed}</small>` : ''}</h3><div class="orbitStar">${esc(m.anchor)}</div></div></div>
 ${m.estimated ? `<p class="fine">${tr('出生时间未知 · 仅按当日稳定星座解读|Unknown birth time · stable signs only')}</p>` : ''}
 <p class="orbitStory">${esc(m.lead)} ${esc(m.link)}</p><p class="orbitFocus">${esc(m.focus)}</p>`
      : fold('塔罗牌面|Drawn cards', s[0]);
    return `<section class="jointSection orbitReport">
 <div class="orbitTop"><span>☽ ${tr('星盘联读|Chart reading')}</span><b>${esc(data.theme)}</b></div>
 ${r.question ? `<p class="orbitQuestion">${esc(r.question)}</p>` : ''}${head}
 <div class="orbitAction"><strong>✦ ${tr('下一步|Next step')}</strong><p>${esc(s.at(-1)[0])}</p></div>
 ${fold('为什么联系这张牌？ · Book T|Why this card? · Book T', s[2])}
 ${fold(m?.estimated ? '本命星座参考|Natal signs' : '本命星盘与行运|Natal chart & transits', s[1])}
 ${s.length === 5 ? fold('延伸阅读 · 本命与牌面互读|Further reading · chart & card pairings', s[3]) : ''}
 <p class="fine">${tr('象征性解读，仅供反思，不预测结果。|Symbolic reflection, not a prediction.')}</p></section>`;
  }
  function clip(r) {
    const d = r.cosmic?.[lang];
    return d
      ? [d.theme, d.summary?.lead, d.summary?.link, ...d.sections.flat()].filter(Boolean).join('\n')
      : '';
  }
  const signElements = ['Fire', 'Earth', 'Air', 'Water'];
  const elementMeta = {
    Fire: ['火|Fire', '行动与热情|Drive & initiative'],
    Earth: ['土|Earth', '务实与稳固|Grounding & tangible steps'],
    Air: ['风|Air', '思考与沟通|Clarity & perspective'],
    Water: ['水|Water', '感受与联结|Emotion & intuition'],
  };
  const personalBodies = ['Sun', 'Moon', 'ASC', 'MC', 'Mercury', 'Venus', 'Mars'];
  function elementOfSign(signNameEn) {
    const idx = zodiac.findIndex((z) => z.split('|')[1] === signNameEn);
    return idx >= 0 ? signElements[idx % 4] : null;
  }
  function cardElement(id) {
    const row = book?.cards?.[id];
    if (row?.element && elementMeta[row.element]) return row.element;
    if (row?.sign) return elementOfSign(row.sign);
    if (id >= 22) return ['Fire', 'Water', 'Air', 'Earth'][Math.floor((id - 22) / 14)] || null;
    // Traditional Book T elemental majors (0 Air, 12 Water, 20 Fire) + zodiacal majors
    return {
      0: 'Air', 4: 'Fire', 5: 'Earth', 6: 'Air', 7: 'Water', 8: 'Fire',
      9: 'Earth', 11: 'Air', 12: 'Water', 13: 'Water', 14: 'Fire',
      15: 'Earth', 17: 'Air', 18: 'Water', 20: 'Fire',
    }[id] || null;
  }
  function dignityBetween(a, b) {
    if (!a || !b) return null;
    if (a === b) return 'echo';
    const pair = [a, b].sort().join('+');
    if (pair === 'Air+Fire' || pair === 'Earth+Water') return 'support';
    if (pair === 'Fire+Water' || pair === 'Air+Earth') return 'oppose';
    return 'neutral';
  }
  function spreadAstroProfile(r, includeChart = true) {
    const picks = r?.picks || [];
    const spreadCounts = { Fire: 0, Earth: 0, Air: 0, Water: 0 };
    const cardEls = picks.map((p) => {
      const el = cardElement(p.id);
      if (el) spreadCounts[el]++;
      return el;
    });
    const dignities = [];
    for (let i = 0; i + 1 < cardEls.length; i++) {
      const rel = dignityBetween(cardEls[i], cardEls[i + 1]);
      if (rel && rel !== 'neutral') {
        const aName = tr(elementMeta[cardEls[i]][0]);
        const bName = tr(elementMeta[cardEls[i + 1]][0]);
        const c1 = cards[picks[i].id]?.[lang] || '';
        const c2 = cards[picks[i + 1].id]?.[lang] || '';
        const relLabel = {
          echo: tr('同元素强化|Reinforcing'),
          support: tr('元素相生|Supportive'),
          oppose: tr('元素相克|Opposing tension'),
        }[rel];
        dignities.push(`${c1}(${aName}) × ${c2}(${bName}) · ${relLabel}`);
      }
    }
    const c = includeChart ? (pending?.chart || (r?.cosmic ? chart : null)) : null;
    const positions = c ? pos(c) : null;
    const stableEntries = c
      ? Object.entries(positions).filter(([body]) => !c.uncertain.includes(body))
      : [];
    const natalCounts = c ? { Fire: 0, Earth: 0, Air: 0, Water: 0 } : null;
    if (c) {
      for (const [body, d] of stableEntries) {
        if (!['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'ASC'].includes(body)) continue;
        natalCounts[signElements[sign(d) % 4]]++;
      }
    }
    const topicKey = c && rules ? (pending?.topic || manual || resolveTopic(r)) : null;
    const rule = topicKey ? rules?.rules?.[topicKey] : null;
    const cardLinks = picks.map((p, i) => {
      const row = book?.cards?.[p.id];
      const el = cardEls[i];
      const matches = [];
      if (c && row) {
        for (const [body, d] of stableEntries) {
          const kind = correspondence(row, body, d, c.timeKnown);
          if (kind) {
            matches.push({
              body: label(body),
              sign: signName(d),
              ...(c.timeKnown ? { house: house(c, d) } : {}),
              kind: {
                planet: tr('行星对应|Planet match'),
                range: tr('十度区精确命中|Exact decan sector'),
                sign: tr('同星座呼应|Sign resonance'),
              }[kind],
            });
          }
        }
      }
      return {
        index: i,
        position: plans[r.plan] ? tr(plans[r.plan][3 + i]) : String(i + 1),
        card: cards[p.id]?.[lang] || '',
        attribution: row ? row.attribution[lang] : '',
        bookMeaning: row ? row.meaning[lang] : '',
        element: el,
        elementLabel: el ? tr(elementMeta[el][0]) : '',
        matches: matches.slice(0, 2),
      };
    });
    let activeTransit = null;
    let focusInfo = null;
    if (c && rule) {
      const priorityBodies = rule.bodies.filter((b) => b in positions && !c.uncertain.includes(b));
      const ranked = priorityBodies.map((body) => ({ body, d: positions[body] }));
      const tHit = closestTransit(rule, ranked, c, new Date(r.date || Date.now()));
      if (tHit) {
        activeTransit = {
          transit_planet: label(tHit.moving),
          aspect: tr(aspects[tHit.angle]),
          natal_planet: label(tHit.body),
          angle: tHit.angle,
          orb: Number(tHit.orb.toFixed(1)),
        };
      }
      focusInfo = {
        theme: rule.title[lang],
        planets: priorityBodies.map((b) => {
          const d = positions[b], h = house(c, d);
          return `${label(b)} · ${signName(d)}${h ? ' · ' + houseText(h) : ''}`;
        }),
        ...(c.timeKnown
          ? { houses: rule.houses.map((h) => `${houseText(h)}(${tr(domains[h - 1])}) · ${signName(c.houses[h - 1])}`) }
          : {}),
      };
    }
    return {
      hasChart: Boolean(c),
      timeKnown: Boolean(c?.timeKnown),
      spreadElements: spreadCounts,
      natalElements: natalCounts,
      dignities: dignities.slice(0, 4),
      cards: cardLinks,
      focus: focusInfo,
      activeTransit,
      elementMeta,
    };
  }
  function aiContext(r = getReading()) {
    const c = pending?.chart || (r?.cosmic ? chart : null);
    if (!c) return null;
    const placements = Object.entries(pos(c))
      .filter(([body]) => !c.uncertain.includes(body))
      .map(([body, d]) => ({
        body: label(body), sign: signName(d), ...(c.timeKnown ? { house: house(c, d) } : {}),
      }));
    const profileInfo = spreadAstroProfile(r, true);
    const shared = {
      time_known: Boolean(c.timeKnown),
      placements,
      ...(profileInfo.focus ? { focus: profileInfo.focus } : {}),
      element_balance: {
        spread: profileInfo.spreadElements,
        natal: profileInfo.natalElements,
        dignities: profileInfo.dignities,
      },
      card_astro_links: profileInfo.cards.map(({ position, card, attribution, elementLabel, matches }) => ({
        position,
        card,
        ...(attribution ? { book_t: attribution } : {}),
        ...(elementLabel ? { element: elementLabel } : {}),
        ...(matches.length ? { matches } : {}),
      })),
    };
    if (!c.timeKnown) return shared;
    const keyAspects = c.aspects
      .filter((a) => personalBodies.includes(a.a) || personalBodies.includes(a.b) || a.orb <= 3)
      .sort((a, b) => a.orb - b.orb)
      .slice(0, 10)
      .map((a) => ({
        a: label(a.a), aspect: tr(aspects[a.angle]), b: label(a.b), orb: Number(a.orb.toFixed(1)),
      }));
    return {
      ...shared,
      houses: c.houses.map((d, i) => ({ house: i + 1, sign: signName(d), domain: tr(domains[i]) })),
      aspects: keyAspects,
      ...(profileInfo.activeTransit ? { active_transit: profileInfo.activeTransit } : {}),
    };
  }
  async function attachToReading(enable) {
    if (!state.session) return false;
    if (!enable) {
      use = false;
      pending = null;
      delete state.session.cosmic;
      tools();
      return false;
    }
    if (!chart) return false;
    if (!book || !rules) await loadSources();
    if (!book || !rules) return false;
    use = true;
    pending = { chart, topic: manual || resolveTopic(state.session) };
    capture();
    return Boolean(state.session.cosmic);
  }
  return {
    init,
    aiContext,
    spreadAstroProfile,
    hasChart: () => Boolean(chart),
    async pairChart(data) {
      await ensureEngine();
      return data ? check(data)[1] : chart;
    },
    letterSky(day){
      if(!chart)return [];
      const values=pos(chart);
      const lines=['Sun','Moon','Mercury','Venus'].filter(b=>b in values&&!chart.uncertain.includes(b))
        .map(b=>label(b)+' · '+signName(values[b]));
      const transit=ArcanaAstro.transit(new Date(day+'T12:00:00'));
      if(Number.isFinite(transit.Moon))lines.push(tr('当日午间月亮|Noon Moon')+' · '+signName(transit.Moon));
      return lines;
    },
    attachToReading,
    ensureSources: () => (book && rules ? Promise.resolve(true) : loadSources()),
    render,
    tools,
    start,
    reference,
    capture,
    spotlight,
    reflection,
    clip,
    openFromTarot() {
      fromTarot = true;
    },
    reset() {
      pending = null;
      manual = '';
      use = !!profile?.enabled;
    },
  };
})();

export { Cosmos };
