#!/usr/bin/env node
/**
 * Builds the landing page: one HTML file per language into legal/site
 * (the Cloudflare Pages root), from site/src/copy.json and the templates
 * below. No framework, no runtime library: static HTML with inline CSS and
 * two small inline scripts, one for the theme switch and one that walks the
 * demo as the page scrolls.
 *
 * The page follows the landing brief agreed on 2026-11-26 (design canvas,
 * page "landing"): hero, the evening it is for, a scroll demo in
 * which a pinned phone plays the app's own flow, the smaller features,
 * privacy, questions and a closing call. The phone's screens are the app's
 * interface drawn in HTML at 390 × 844 and scaled, not screenshots: they
 * follow the theme, translate with the page and weigh nothing.
 *
 * legal/site is not tracked; it is rebuilt before every deploy, so
 * everything the page needs is copied in here. `--preview` also writes
 * site/preview-<lang>.html, the same page without the document skeleton,
 * for the Artifact viewer. `--og <dir>` writes only the share image's pages
 * into <dir> and stops; site/tools/og.py renders them.
 */
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'legal', 'site');
const COPY = JSON.parse(readFileSync(join(ROOT, 'site', 'src', 'copy.json'), 'utf8'));
/** The App Store link as a QR code, made once with a QR encoder and checked with Core Image. */
const QR = readFileSync(join(ROOT, 'site', 'src', 'app-store-qr.svg'), 'utf8').trim();
/**
 * Apple's own "Download on the App Store" badge, black, as downloaded from
 * toolbox.marketingtools.apple.com on 2026-11-26 and kept unedited in
 * site/src. Apple has no Ukrainian badge, and its guidelines send a language
 * without one to the English badge, so both pages carry it. Only what does not
 * draw is taken off here: the file's title and ids, which would repeat on the
 * page, and its fixed size, which the stylesheet sets instead.
 */
const BADGE = readFileSync(join(ROOT, 'site', 'src', 'app-store-badge.svg'), 'utf8')
  .replace(/<title>[^<]*<\/title>/, '')
  .replace(/ id="[^"]*"/g, '')
  .replace(/ width="[^"]*" height="[^"]*"/, ' aria-hidden="true" focusable="false"')
  .replace(/>\s+</g, '><')
  .trim();
const SITE = 'https://vidlun.app';
const APP_STORE = 'https://apps.apple.com/app/id6806530807';
const preview = process.argv.includes('--preview');

/**
 * A short fingerprint of a folder's files, put on their URLs. The images are
 * cached for a week under names that never change, so without it a returning
 * visitor would see last week's images beside this week's copy.
 */
function fingerprint(folder) {
  const hash = createHash('sha1');
  for (const file of readdirSync(join(ROOT, 'site', folder)).sort()) {
    hash.update(file).update(readFileSync(join(ROOT, 'site', folder, file)));
  }
  return hash.digest('hex').slice(0, 8);
}
const OG_VERSION = fingerprint('og');

const escape = (text) =>
  String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The headline with its one lime mark, the identity's highlight behind a headline. */
function headline(title, mark) {
  const safe = escape(title);
  const marked = escape(mark);
  return safe.includes(marked) ? safe.replace(marked, `<mark class="hl">${marked}</mark>`) : safe;
}


/** The theme switch's icons: a half-filled circle for the system, a sun, a moon. */
const THEME_ICONS = {
  system: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" stroke="none"/></svg>',
  light: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></svg>',
  dark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z"/></svg>',
};

/** The three privacy facts' icons: no account, audio on the phone, text with a lock. */
const FACTS = [
  '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7M3 3l18 18"/></svg>',
  '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="2.6"/><path d="M9 11.5v1M11 9v6M13 10.5v3M15 8v8"/></svg>',
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 11h9M4 16h6"/><rect x="14" y="14" width="7" height="6" rx="1.4"/><path d="M15.8 14v-1.6a1.7 1.7 0 0 1 3.4 0V14"/></svg>',
];

// ---------------------------------------------------------------- the app's own interface, for the phone

const MIC = '<svg class="a-mic" viewBox="0 0 28 34" aria-hidden="true"><rect x="9" y="2" width="10" height="15" rx="5"/><path d="M4 15a10 10 0 0 0 20 0M14 25v6"/></svg>';
const MARK = '<svg class="a-mark" viewBox="0 0 52 20" aria-hidden="true"><path d="M2 12C5 2 8 2 10 12s5 8 8-3 5-3 7 2"/><circle cx="32" cy="12" r="2"/><circle cx="39" cy="12" r="1.6" opacity=".7"/><circle cx="45" cy="12" r="1.3" opacity=".45"/></svg>';
const TRASH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6"/></svg>';
const BACK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>';
const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const PLAY = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 3.6 16 10 6 16.4z"/></svg>';
const SPARK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z"/></svg>';
const TABS = [
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.4 12 4l9 7.4M5.6 10.6V20h12.8v-9.4"/></svg>',
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.6h10.5a1.9 1.9 0 0 1 1.9 1.9V20.4H7.9A1.9 1.9 0 0 1 6 18.5V3.6ZM9.6 8.4h5.4M9.6 12.4h5.4"/></svg>',
  '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.4" r="3.8"/><path d="M4.8 20c1.6-4 4.3-5.6 7.2-5.6s5.6 1.6 7.2 5.6"/></svg>',
];

const tap = (name) => `<i class="a-tap" data-tap="${name}"></i>`;
const tabs = (active) => `<div class="a-tabs">${TABS.map((icon, i) => `<i><span${i === active ? ' class="on"' : ''}>${icon}</span></i>`).join('')}</div>`;

/** The capture card's header: back, "new entry", the bin, and its three steps. */
function cardHead(a, step) {
  const bars = [0, 1, 2].map((i) => `<i${i < step ? ' class="on"' : ''}></i>`).join('');
  return `<div class="a-head"><div class="a-head-row"><span class="a-icon">${step > 1 ? BACK : ''}</span><span class="a-kick">${escape(a.newEntry)}</span><span class="a-icon a-bin">${TRASH}</span></div><div class="a-steps">${bars}</div></div>`;
}

function homeScreen(a, live) {
  const strip = a.days.map((day) => `<div>${escape(day)}<b></b></div>`).join('');
  return `<div class="a-scr a-home${live ? '' : ' on'}"${live ? ' data-scene="home"' : ''}>
  <div class="a-date">${escape(a.date)}</div>
  <div class="a-strip">${strip}</div>
  <div class="a-links"><span>${escape(a.yesterday)}</span><span>${escape(a.week)}</span></div>
  <div class="a-h1">${escape(a.prompt)}</div>
  <div class="a-rec"><span class="ring"></span><span class="ring"></span><div class="a-btn"><span class="a-gloss"></span>${MIC}${MARK}</div>${live ? tap('rec') : ''}</div>
  <div class="a-hint">${escape(a.recordHint)}</div>
  ${tabs(0)}
</div>`;
}

function liveScreens(a) {
  const heights = [36, 28, 38, 21, 58, 25, 28, 72, 35, 86, 43, 34, 46, 30, 64, 45, 24, 48, 19, 17, 14];
  const bars = heights.map((h, i) => `<i style="height:${h}px;animation-duration:${(0.55 + ((i * 37) % 9) / 20).toFixed(2)}s;animation-delay:-${(((i * 53) % 10) / 10).toFixed(1)}s"></i>`).join('');
  const wave = [8, 14, 22, 30, 18, 11, 25, 33, 20, 13, 9, 17, 28, 34, 24, 15, 10, 21, 31, 26, 16, 12, 19, 29, 23, 14, 9, 18, 27, 20].map((h, i) => `<i style="height:${h}px"${i === 0 ? ' class="on"' : ''}></i>`).join('');
  const keys = ['tired', 'calm'];
  const chips = a.emotions
    .map((label, i) => (i < 2 ? `<span class="a-chip" data-chip="${keys[i]}">${escape(label)}${CROSS}${tap(keys[i])}</span>` : `<span class="a-chip">${escape(label)}</span>`))
    .join('');
  const moodTones = ['m5', 'm4', 'm3', 'm2', 'm2'];
  const rows = a.moods.map((label, i) => `<div class="a-mrow"><i class="${moodTones[i]}"></i><span>${escape(label)}</span>${TICK}${i === 1 ? tap('good') : ''}</div>`).join('');
  // October 2026 starts on a Thursday; the 16th is the evening the demo follows.
  const moods = { 1: 4, 2: 4, 3: 5, 4: 4, 5: 3, 6: 4, 7: 3, 8: 4, 9: 3, 10: 4, 11: 4, 12: 3, 13: 2, 14: 3, 15: 2 };
  const cells = ['<i></i>', '<i></i>', '<i></i>'];
  for (let day = 1; day <= 31; day += 1) {
    if (day < 16) cells.push(`<i><b class="m${moods[day]}"></b></i>`);
    else if (day === 16) cells.push('<i class="today"><b></b></i>');
    else cells.push('<i><b class="later"></b></i>');
  }
  const counts = [[6, 7], [5, 6], [1, 2]];
  const emotionBars = a.monthEmotions
    .map((label, i) => `<div class="a-ebar" style="--a:${counts[i][0]};--b:${counts[i][1]}"><div><span>${escape(label)}<em>+1</em></span><b><s>${counts[i][0]}</s><u>${counts[i][1]}</u></b></div><span class="a-track"><span></span></span></div>`)
    .join('');
  return `${homeScreen(a, true)}
<div class="a-scr a-recs" data-scene="rec"><div class="a-room">
  <div class="a-top"><div class="a-live">${escape(a.listening)}</div><div class="a-timer">0:00</div></div>
  <div class="a-bars">${bars}</div>
  <div class="a-bottom"><div class="a-rhint">${escape(a.recHint)}</div><div class="a-ctrls">
    <div class="a-ctrl leave"><span class="c"><b>${CROSS}</b></span>${escape(a.leave)}</div>
    <div class="a-ctrl pause"><span class="c"><b><i></i><i></i></b></span>${escape(a.pause)}</div>
    <div class="a-ctrl done"><span class="c"><b>${TICK}</b>${tap('done')}</span>${escape(a.done)}</div>
  </div></div>
</div></div>
<div class="a-scr a-proc" data-scene="proc">
  <div class="a-proc-title">${escape(a.thinking)}<span><i></i><i></i><i></i></span></div>
  <div class="a-skel"><i></i><i></i><i></i><i></i></div>
  <p>${escape(a.thinkingHint)}</p>
</div>
<div class="a-scr a-card rise" data-scene="words">
  ${cardHead(a, 1)}
  <div class="a-title">${escape(a.words)}</div>
  <div class="a-said">
    <div class="a-player"><span class="a-play">${PLAY}</span><span class="a-wave">${wave}</span><span class="a-len">0:24</span></div>
    <p>${escape(a.transcript)}</p>
    <div class="a-kick">${escape(a.topics)}</div>
    <div class="a-topics">${a.topicList.map((t) => `<span>${escape(t)}</span>`).join('')}</div>
  </div>
  <div class="a-cta"><span>${escape(a.chooseEmotion)}${tap('next1')}</span></div>
</div>
<div class="a-scr a-card" data-scene="feel">
  ${cardHead(a, 2)}
  <div class="a-title">${escape(a.question)}</div>
  <div class="a-chips">${chips}<span class="a-own" data-word="${escape(a.own)}" data-state="add"><span class="a-chip typing"><span class="a-own-text"></span><i class="caret"></i></span><span class="a-chip on">${escape(a.own)}${CROSS}</span><span class="a-add">${escape(a.addEmotion)}${tap('add')}</span></span></div>
  <div class="a-together">${SPARK}${escape(a.together)}</div>
  <div class="a-cta"><span class="a-mood-btn dim">${escape(a.chooseMood)}${tap('next2')}</span></div>
</div>
<div class="a-scr a-card" data-scene="mood">
  ${cardHead(a, 3)}
  <div class="a-title big">${escape(a.moodTitle)}</div>
  <div class="a-moods">${rows}</div>
  <div class="a-cta"><span>${escape(a.save)}${tap('save')}</span></div>
</div>
<div class="a-scr a-saved" data-scene="saved"><div>${escape(a.saved)}</div></div>
<div class="a-scr a-month" data-scene="month">
  <div class="a-month-head"><div>${escape(a.month)}</div><span>${escape(a.moodByDay)}</span></div>
  <div class="a-cal">${a.weekHeads.map((h) => `<i class="h">${escape(h)}</i>`).join('')}${cells.join('')}</div>
  <div class="a-sub">${escape(a.yourEmotions)}</div>
  <div class="a-ebars">${emotionBars}</div>
</div>
<div class="a-scr a-me" data-scene="me">
  <div class="a-h1 me">${escape(a.me)}</div>
  <div class="a-box"><div class="a-row"><span><b>Face ID</b><em class="off">${escape(a.lockOff)}</em><em class="on">${escape(a.lockOn)}</em></span><span class="a-switch"><i></i>${tap('lock')}</span></div></div>
  <div class="a-box">
    <div class="a-row"><span><b>${escape(a.backup)}</b><em>${escape(a.backupLast)}</em></span><span class="a-pill">${escape(a.backupAction)}</span></div>
    <div class="a-row"><span><b>${escape(a.restore)}</b><em>${escape(a.restoreHint)}</em></span><span class="a-pill">${escape(a.restoreAction)}</span></div>
  </div>
  <p class="a-note">${escape(a.icloud)}</p>
  ${tabs(2)}
</div>`;
}

/** A phone frame round the app's screens; the frame carries the description, the screens are decoration. */
function phone(label, screens) {
  return `<div class="phone" role="img" aria-label="${escape(label)}"><div class="screen"><div class="app" aria-hidden="true">${screens}<div class="a-status"><span>9:41</span><i class="island"></i><i class="batt"><b></b></i></div></div></div></div>`;
}

// ---------------------------------------------------------------- the page's own parts

function badge(c) {
  return `<a class="badge" href="${APP_STORE}" aria-label="${escape(c.badge)}">${BADGE}</a>`;
}

function pop(c, i) {
  const p = c.demo.pops;
  const a = c.app;
  if (i === 0) {
    return `<div class="pop-row"><span class="pop-app">${MARK}</span><span class="pop-kick">${escape(p.remindTime)}</span></div><b>${escape(p.remindTitle)}</b><span>${escape(p.remindBody)}</span><small>${escape(p.remindNote)}</small>`;
  }
  if (i === 1) {
    return `<small class="pop-kick">${escape(p.heardKicker)}</small><b class="quote">${escape(p.heardText)}</b><span class="pop-live">${escape(p.heardNote)}</span>`;
  }
  if (i === 2) {
    return `<small class="pop-kick">${escape(p.ownKicker)}</small><span class="pop-chip">${escape(a.own)}</span><span>${escape(p.ownNote)}</span>`;
  }
  if (i === 3) {
    return `<small class="pop-kick">${escape(p.monthKicker)}</small><div class="pop-count"><span>${escape(a.monthEmotions[0])}</span><b>7<em>+1</em></b></div><span class="pop-track"><span></span></span>`;
  }
  const face = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3H5a2 2 0 0 0-2 2v2M17 3h2a2 2 0 0 1 2 2v2M7 21H5a2 2 0 0 1-2-2v-2M17 21h2a2 2 0 0 0 2-2v-2M9 9v1M15 9v1M12 9v4h-1M9 16c1.6 1.2 4.4 1.2 6 0"/></svg>';
  return `<div class="pop-row"><span class="pop-face">${face}</span><span class="pop-lock"><b>${escape(p.lockTitle)}</b><span>${escape(p.lockBody)}</span></span></div>`;
}

function bento(c) {
  const b = c.bento;
  const search = `<div class="f-search"><span class="f-field"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>${escape(b.search.query)}</span>
    <div class="f-result"><small>${escape(b.search.date)}</small><p>${escape(b.search.before)}<mark>${escape(b.search.query)}</mark>${escape(b.search.after)}</p><span>${PLAY}${escape(b.search.plays)}</span></div></div>`;
  const voiceBars = [10, 18, 26, 14, 30, 22, 12, 28, 20, 16, 24, 32, 18, 10, 26, 22, 14, 30, 20, 12].map((h, i) => `<i style="height:${h}px"${i < 9 ? ' class="on"' : ''}></i>`).join('');
  const voice = `<div class="f-voice"><div class="f-voice-top"><small>${escape(b.voice.kicker)}</small><span class="paid">${escape(b.paid)}</span></div><p>${escape(b.voice.days)}</p>
    <div class="f-voice-play"><span>${PLAY}</span><span class="f-voice-bars">${voiceBars}</span></div><div class="f-seg"><span class="on">${escape(b.voice.glimpse)}</span><span>${escape(b.voice.whole)}</span></div></div>`;
  const anywhere = `<div class="f-any"><span class="f-tile">${MIC}<small>${escape(b.anywhere.tile)}</small></span><span class="f-ways">${b.anywhere.ways.map((w) => `<span>${escape(w)}</span>`).join('')}</span></div>`;
  const affirm = `<div class="f-affirm" aria-hidden="true">${['a1', 'a2', 'a3', 'a4', 'a5'].map((k) => `<i class="${k}"></i>`).join('')}</div>`;
  const dots = [0, 1, 2, 3, 4]
    .map((i) => {
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
      return `<i${i < 2 ? ' class="on"' : ''} style="left:${(41 + 38 * Math.cos(angle)).toFixed(1)}px;top:${(41 + 38 * Math.sin(angle)).toFixed(1)}px"></i>`;
    })
    .join('');
  const ground = `<div class="f-ground"><span class="f-ring">${dots}</span><span><b>${escape(b.ground.step)}</b><span>${escape(b.ground.hint)}</span><small>${escape(b.ground.count)}</small></span></div>`;
  const card = (kind, item, fragment) => `<li class="f ${kind}"><h3>${escape(item.title)}</h3><p>${escape(item.body)}</p>${fragment}</li>`;
  return `<ul class="bento-grid">
      ${card('f-wide', b.search, search)}
      ${card('f-narrow', b.voice, voice)}
      ${card('f-third', b.anywhere, anywhere)}
      ${card('f-third', b.affirm, affirm)}
      ${card('f-third', b.ground, ground)}
    </ul>`;
}

// ---------------------------------------------------------------- styles

const CSS = `
:root{--canvas:#FBF7F0;--paper:#FFFCF6;--ink:#16181D;--ink-soft:#6C6F78;--ink-faint:#8A8D95;--line:#E2DACB;--line-soft:#F7F1E6;--skel:#EFE8DC;--accent:#4433E0;--accent-ink:#3226BF;--accent-soft:#E8E5FD;--lime:#D7F26B;--lime-soft:#EEF6D2;--lime-ink:#4A6800;--panel:#16181D;--on-panel:#FBF7F0;--on-panel-soft:rgba(251,247,240,.7);--on-panel-line:rgba(251,247,240,.16);--panel-glow:rgba(215,242,107,.3);--bezel:#16181D;--shadow:0 34px 70px -34px rgba(22,24,29,.45);--card-shadow:0 24px 48px -18px rgba(22,24,29,.35);--glow:rgba(215,242,107,.55);--glow2:rgba(232,229,253,.9);--chip:#2E7DE9;--m5:#6F9B00;--m4:#6F9B00;--m3:#D08700;--m2:#C0663A;--rec:#16181D;--disc:#16181D;--disc-glyph:#D7F26B;--bar1:#9DC41A;--bar2:#6E5BFF;--leave:#D92D35;--leave-ink:#C4262E;--done:#1F9D55;--done-ink:#1F7A45;--a1:#F3E39A;--a2:#CFE3F5;--a3:#F6C9B8;--a4:#D9EFC2;--a5:#E3DAF7;color-scheme:light}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--canvas:#14161B;--paper:#1B1E25;--ink:#F2EEE6;--ink-soft:#A9AEB8;--ink-faint:#8B9099;--line:#2C313B;--line-soft:#232833;--skel:#2A2F38;--accent:#8B7BFF;--accent-ink:#A79BFF;--accent-soft:#232149;--lime:#AFD64A;--lime-soft:#27311C;--lime-ink:#C9EC6B;--panel:#22262F;--on-panel:#F2EEE6;--on-panel-soft:rgba(242,238,230,.7);--on-panel-line:rgba(242,238,230,.14);--panel-glow:rgba(175,214,74,.2);--bezel:#2A2F38;--shadow:0 34px 70px -34px rgba(0,0,0,.7);--card-shadow:0 24px 48px -18px rgba(0,0,0,.6);--glow:rgba(175,214,74,.16);--glow2:rgba(139,123,255,.16);--chip:#7FB0F5;--m5:#AFD64A;--m4:#AFD64A;--m3:#E2B23B;--m2:#E0875C;--rec:#22262F;--disc:#AFD64A;--disc-glyph:#16181D;--bar1:#AFD64A;--bar2:#8B7BFF;--leave:#FF6B6B;--leave-ink:#FF8A8A;--done:#5FD08F;--done-ink:#7EDDA6;--a1:#5C5326;--a2:#2D4459;--a3:#5A3A2E;--a4:#3A4D2A;--a5:#3F3760;color-scheme:dark}}
:root[data-theme="dark"]{--canvas:#14161B;--paper:#1B1E25;--ink:#F2EEE6;--ink-soft:#A9AEB8;--ink-faint:#8B9099;--line:#2C313B;--line-soft:#232833;--skel:#2A2F38;--accent:#8B7BFF;--accent-ink:#A79BFF;--accent-soft:#232149;--lime:#AFD64A;--lime-soft:#27311C;--lime-ink:#C9EC6B;--panel:#22262F;--on-panel:#F2EEE6;--on-panel-soft:rgba(242,238,230,.7);--on-panel-line:rgba(242,238,230,.14);--panel-glow:rgba(175,214,74,.2);--bezel:#2A2F38;--shadow:0 34px 70px -34px rgba(0,0,0,.7);--card-shadow:0 24px 48px -18px rgba(0,0,0,.6);--glow:rgba(175,214,74,.16);--glow2:rgba(139,123,255,.16);--chip:#7FB0F5;--m5:#AFD64A;--m4:#AFD64A;--m3:#E2B23B;--m2:#E0875C;--rec:#22262F;--disc:#AFD64A;--disc-glyph:#16181D;--bar1:#AFD64A;--bar2:#8B7BFF;--leave:#FF6B6B;--leave-ink:#FF8A8A;--done:#5FD08F;--done-ink:#7EDDA6;--a1:#5C5326;--a2:#2D4459;--a3:#5A3A2E;--a4:#3A4D2A;--a5:#3F3760;color-scheme:dark}
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;scroll-behavior:smooth;--ease:cubic-bezier(0.2,0,0,1);--head:76px}
@media (max-width:760px){html{--head:56px}}
@media (prefers-reduced-motion: reduce){html{scroll-behavior:auto}}
body{margin:0;background:var(--canvas);color:var(--ink);font:400 18px/1.55 "IBM Plex Sans",-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;padding-inline:clamp(16px,5.5vw,80px);position:relative;isolation:isolate;overflow-x:clip}
@media (max-width:760px){body{font-size:16px}}
a{color:var(--accent-ink)}
a:focus-visible,button:focus-visible,summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
h1,h2,h3{font-family:Unbounded,"IBM Plex Sans",-apple-system,sans-serif;font-weight:500;line-height:1.1;margin:0;text-wrap:balance}
p{margin:0}
.wrap{max-width:1280px;margin-inline:auto}
.g{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));column-gap:24px}
.eyebrow{font-size:14px;letter-spacing:.1em;text-transform:uppercase;color:var(--ink-soft)}
.lede{color:var(--ink-soft);font-size:clamp(17px,1.4vw,20px);line-height:1.5}
.hl{background:none;color:inherit;position:relative;white-space:nowrap;z-index:0}
.hl::before{content:"";position:absolute;left:-.06em;right:-.06em;top:.84em;height:.24em;background:var(--lime);border-radius:.12em;transform:rotate(-1deg);z-index:-1;transform-origin:left;animation:mark .7s .4s var(--ease) both}
@keyframes mark{from{transform:scaleX(0) rotate(-1deg)}to{transform:scaleX(1) rotate(-1deg)}}
.skip{position:absolute;left:-999px;top:8px;background:var(--paper);padding:8px 12px;border-radius:8px}
.skip:focus{left:16px;z-index:40}
.top{position:sticky;top:0;z-index:30;height:var(--head);margin-inline:calc(-1 * clamp(16px,5.5vw,80px));padding-inline:clamp(16px,5.5vw,80px);background:color-mix(in srgb,var(--canvas) 86%,transparent);border-bottom:1px solid transparent;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);transition:border-color .2s}
.past-hero .top{border-bottom-color:var(--line)}
.top-in{height:100%;display:flex;align-items:center;gap:14px}
.brand{font-family:Unbounded,sans-serif;font-weight:500;font-size:24px;letter-spacing:-.03em;color:var(--ink);text-decoration:none}
.tools{display:flex;align-items:center;gap:12px;margin-left:auto}
.lang{font-size:15px;color:var(--ink-soft);text-decoration:none;border:1px solid var(--line);border-radius:999px;padding:8px 14px;background:var(--paper)}
.lang:hover{color:var(--ink)}
.theme{display:inline-flex;border:1px solid var(--line);border-radius:999px;background:var(--paper);padding:3px}
.theme button{font:inherit;color:var(--ink-soft);background:none;border:0;border-radius:999px;padding:6px 10px;cursor:pointer;display:inline-flex;align-items:center}
.theme button:hover{color:var(--ink)}
.theme svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round}
.theme button span{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.theme button[aria-pressed="true"]{background:var(--ink);color:var(--canvas)}
.dl{display:inline-flex;align-items:center;height:44px;border-radius:999px;background:var(--ink);color:var(--canvas);padding:0 20px;font-weight:500;font-size:15px;text-decoration:none;opacity:0;transform:translateY(-6px);pointer-events:none;transition:opacity .2s var(--ease),transform .2s var(--ease)}
.past-hero .dl,html:not(.js) .dl{opacity:1;transform:none;pointer-events:auto}
.dl:hover,.bar:hover{filter:brightness(1.12)}
@media (max-width:760px){.brand{font-size:21px}.lang{font-size:14px;padding:6px 11px}.theme button{padding:6px 8px}.dl{display:none}}
.badge{display:inline-flex;justify-content:center;border-radius:13px;line-height:0}
.badge svg{display:block;height:56px;width:auto;fill:#000}
.qr{width:128px;height:128px;padding:8px;border-radius:16px;background:#fff;border:1px solid var(--line);color:#16181D}
.qr svg{display:block;width:100%;height:100%}
.qr-hint{font-size:13px;line-height:18px;color:var(--ink-faint);max-width:16em}
.minifacts{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px;font-size:15px;line-height:22px;color:var(--ink-soft)}
.minifacts li{display:flex;align-items:center;gap:9px}
.minifacts li::before{content:"";width:6px;height:6px;border-radius:3px;background:var(--ink);flex:none}

/* the phone */
.phone{--s:.7;position:relative;flex:none;width:calc(390px * var(--s) + 20px);height:calc(844px * var(--s) + 20px);border-radius:calc(62px * var(--s) + 10px);padding:10px;background:var(--bezel);box-shadow:var(--shadow)}
.screen{position:relative;width:calc(390px * var(--s));height:calc(844px * var(--s));border-radius:calc(62px * var(--s));overflow:hidden;isolation:isolate;transform:translateZ(0);background:var(--canvas)}
.app{position:absolute;left:0;top:0;width:390px;height:844px;transform:scale(var(--s));transform-origin:0 0;font-family:"IBM Plex Sans",-apple-system,sans-serif;font-size:15px;line-height:1.4;color:var(--ink);text-align:left}
.glow{position:relative;display:flex;justify-content:center;align-items:center}
.glow::before{content:"";position:absolute;width:560px;height:560px;max-width:120vw;border-radius:50%;background:radial-gradient(closest-side,var(--glow),transparent 72%);z-index:-1}

/* the app's screens */
.app svg{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.a-status{position:absolute;left:0;right:0;top:0;height:54px;padding:0 34px 0 44px;display:flex;align-items:center;justify-content:space-between;font-weight:600;font-size:16px;z-index:6}
.a-status .island{position:absolute;left:136px;top:11px;width:118px;height:34px;border-radius:20px;background:#000}
.a-status .batt{width:22px;height:11px;border-radius:3px;border:1.5px solid var(--ink);padding:1.5px;display:flex}
.a-status .batt b{flex:1;border-radius:1px;background:var(--ink)}
.a-scr{position:absolute;inset:0;background:var(--canvas);opacity:0;visibility:hidden;transform:translateY(16px);transition:opacity .35s var(--ease),transform .35s var(--ease),visibility 0s .35s}
.a-scr.on{opacity:1;visibility:visible;transform:none;transition:opacity .35s var(--ease),transform .35s var(--ease)}
.a-scr.rise{transform:translateY(40px)}
.a-scr.rise.on{transform:none}
.a-tap{position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(22,24,29,.16);box-shadow:0 0 0 2px rgba(255,255,255,.9),0 4px 14px rgba(22,24,29,.25);opacity:0;pointer-events:none;z-index:5}
.a-tap.go{animation:a-tap .6s ease-out}
@keyframes a-tap{0%{transform:scale(1.5);opacity:0}35%{transform:scale(1);opacity:1}70%{transform:scale(.86);opacity:1}100%{transform:scale(1.25);opacity:0}}
.a-home{padding:70px 22px 0}
.a-date{height:44px;display:flex;align-items:center;font-size:13px;letter-spacing:1.3px;text-transform:uppercase;color:var(--ink-soft)}
.a-strip{display:flex;gap:6px;margin-top:20px}
.a-strip div{flex:1;display:flex;flex-direction:column;align-items:center;gap:8px;font-size:12px;line-height:16px}
.a-strip b{width:100%;height:34px;border:1.5px solid var(--ink);border-radius:12px;display:flex;align-items:center;justify-content:center}
.a-strip b::after{content:"";width:7px;height:7px;border-radius:4px;background:var(--ink)}
.a-strip div:last-child b{border-color:var(--line)}
.a-strip div:last-child b::after{display:none}
.a-links{display:flex;justify-content:space-between;margin-top:12px;font-size:14px;line-height:21px;color:var(--ink-soft)}
.a-h1{margin-top:20px;font:500 31px/36px Unbounded,sans-serif;letter-spacing:-.9px}
.a-h1.me{margin:8px 0 22px}
.a-rec{position:relative;width:196px;height:196px;margin:12px auto 0;display:flex;align-items:center;justify-content:center}
.a-rec .ring{position:absolute;inset:22px;border-radius:50%;border:1.5px solid var(--ink);opacity:0;animation:a-ring 3.4s cubic-bezier(.2,.6,.3,1) infinite}
.a-rec .ring+.ring{animation-delay:1.7s}
@keyframes a-ring{from{transform:scale(1);opacity:.5}to{transform:scale(1.55);opacity:0}}
.a-btn{position:relative;width:152px;height:152px;border-radius:76px;background:var(--rec);box-shadow:0 14px 28px rgba(22,24,29,.22);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;overflow:hidden}
.a-gloss{position:absolute;left:18px;top:14px;width:80px;height:44px;border-radius:40px;background:rgba(255,255,255,.07);transform:rotate(-14deg)}
.app .a-mic{width:34px;height:41px;stroke:#FBF7F0;stroke-width:2.6}
.app .a-mark{width:52px;height:20px;stroke:#D7F26B;stroke-width:3;fill:none}
.app .a-mark circle{fill:#D7F26B;stroke:none}
.a-hint{margin-top:4px;text-align:center;font-size:15px;line-height:24px;color:var(--ink-soft)}
.a-tabs{position:absolute;left:14px;right:14px;bottom:26px;height:66px;border-radius:999px;background:color-mix(in srgb,var(--canvas) 86%,transparent);border:1px solid var(--line);padding:0 8px;display:flex;align-items:center}
.a-tabs i{flex:1;display:flex;justify-content:center}
.a-tabs span{width:46px;height:46px;border-radius:23px;display:flex;align-items:center;justify-content:center;color:var(--ink-soft)}
.a-tabs span.on{background:var(--ink);color:var(--canvas)}
.a-tabs svg{width:23px;height:23px;stroke-width:2.1}
.a-recs{padding:59px 12px 34px;display:flex}
.a-room{flex:1;border-radius:34px;border:1px solid var(--line);background:var(--paper);padding:44px 26px 34px;display:flex;flex-direction:column;align-items:center;justify-content:space-between}
.a-top{display:flex;flex-direction:column;align-items:center;gap:8px}
.a-live{display:flex;align-items:center;gap:8px;font-size:13px;line-height:18px;letter-spacing:1.3px;text-transform:uppercase;color:var(--ink-soft)}
.a-live::before{content:"";width:8px;height:8px;border-radius:4px;background:var(--m5)}
.a-timer{font:400 36px/43px Unbounded,sans-serif;letter-spacing:-.7px;font-variant-numeric:tabular-nums}
.a-bars{display:flex;align-items:center;gap:5px;height:108px}
.a-bars i{width:6px;border-radius:3px;background:var(--bar2);animation:a-bar 1s ease-in-out infinite alternate}
.a-bars i:nth-child(3n+1){background:var(--bar1)}
@keyframes a-bar{0%{transform:scaleY(.35)}50%{transform:scaleY(1)}100%{transform:scaleY(.5)}}
.a-bottom{width:100%;display:flex;flex-direction:column;align-items:center;gap:18px}
.a-rhint{font-size:15px;line-height:24px;color:var(--ink-soft);text-align:center}
.a-ctrls{width:100%;display:grid;grid-template-columns:repeat(3,1fr)}
.a-ctrl{justify-self:center;display:flex;flex-direction:column;align-items:center;gap:8px;font-size:13px;line-height:18px;color:var(--ink-soft)}
.a-ctrl .c{position:relative;width:84px;height:84px;display:flex;align-items:center;justify-content:center}
.a-ctrl b{width:64px;height:64px;border-radius:32px;display:flex;align-items:center;justify-content:center}
.a-ctrl svg{width:25px;height:25px;stroke-width:2.3}
.a-ctrl.leave{color:var(--leave-ink)}.a-ctrl.leave b{background:color-mix(in srgb,var(--leave) 11%,transparent);color:var(--leave)}
.a-ctrl.done{color:var(--done-ink)}.a-ctrl.done b{background:color-mix(in srgb,var(--done) 13%,transparent);color:var(--done)}
.a-ctrl.pause b{width:84px;height:84px;border-radius:42px;background:var(--disc);gap:7px;box-shadow:0 12px 24px rgba(22,24,29,.18)}
.a-ctrl.pause b i{width:6px;height:21px;border-radius:2px;background:var(--disc-glyph)}
.a-proc{padding:82px 24px 40px;display:flex;flex-direction:column;gap:30px}
.a-proc-title{display:flex;align-items:center;gap:10px;font:500 22px/31px Unbounded,sans-serif;letter-spacing:-.44px}
.a-proc-title span{display:flex;gap:4px;padding-bottom:4px}
.a-proc-title i{width:5px;height:5px;border-radius:3px;background:var(--accent);animation:a-dot 1.1s ease-in-out infinite}
.a-proc-title i:nth-child(2){animation-delay:.18s}.a-proc-title i:nth-child(3){animation-delay:.36s}
@keyframes a-dot{0%,100%{opacity:.25}50%{opacity:1}}
.a-skel{border:1px solid var(--line);border-radius:26px;background:var(--paper);padding:24px;display:flex;flex-direction:column;gap:12px}
.a-skel i{height:19px;border-radius:8px;background:var(--skel)}
.a-skel i:first-child{height:13px;width:44%;margin-bottom:6px}.a-skel i:nth-child(3){width:82%}.a-skel i:nth-child(4){width:58%}
.a-proc p{font-size:14px;line-height:21px;color:var(--ink-faint)}
.a-card{padding:50px 22px 0;display:flex;flex-direction:column;gap:14px}
.a-head{display:flex;flex-direction:column;gap:10px}
.a-head-row{height:44px;display:flex;align-items:center;justify-content:space-between}
.a-icon{width:33px;display:flex}.a-icon svg{width:22px;height:22px}.a-bin{justify-content:flex-end;color:#D93A2E}
.a-kick{font-size:13px;line-height:18px;letter-spacing:1.3px;text-transform:uppercase;color:var(--ink-faint)}
.a-steps{display:flex;gap:6px}.a-steps i{flex:1;height:3px;border-radius:2px;background:var(--line)}.a-steps i.on{background:var(--ink)}
.a-title{font:500 25px/30px Unbounded,sans-serif;letter-spacing:-.8px}
.a-title.big{font-size:27px;line-height:32px}
.a-said{border-radius:22px;background:var(--line-soft);padding:18px 20px;display:flex;flex-direction:column;gap:14px}
.a-said p{font-size:17px;line-height:27px}
.a-player{display:flex;align-items:center;gap:12px}
.a-play{flex:none;width:42px;height:42px;border-radius:21px;background:var(--ink);color:var(--canvas);display:flex;align-items:center;justify-content:center}
.a-play svg{width:15px;height:15px;fill:currentColor;stroke:none}
.a-wave{flex:1;display:flex;align-items:center;gap:3px;height:34px}.a-wave i{flex:1;border-radius:2px;background:var(--line)}.a-wave i.on{background:var(--m5)}
.a-len{font-size:14px;color:var(--ink-soft);font-variant-numeric:tabular-nums}
.a-topics{display:flex;flex-wrap:wrap;gap:8px;margin-top:-6px}
.a-topics span{border:1.5px solid var(--line);border-radius:999px;padding:6px 13px;font-size:14px;line-height:21px;color:var(--ink-soft)}
.a-cta{position:absolute;left:0;right:0;bottom:0;padding:22px 22px 30px;background:linear-gradient(to bottom,transparent,var(--canvas) 22px)}
.a-cta>span{position:relative;display:block;width:100%;padding:17px 20px;border-radius:999px;background:var(--ink);color:var(--canvas);font-weight:500;font-size:16px;line-height:21px;text-align:center;transition:opacity .25s}
.a-cta>span.dim{opacity:.4}
.a-chips{display:flex;flex-wrap:wrap;align-items:flex-start;gap:8px}
.a-chip{position:relative;display:inline-flex;align-items:center;gap:6px;border:1.5px solid var(--chip);border-radius:999px;padding:6px 12px;font-size:14px;line-height:21px;color:var(--chip);transition:background .25s,padding .25s}
.a-chip svg{display:none;width:12px;height:12px}
.a-chip.on{background:color-mix(in srgb,var(--chip) 14%,transparent);padding:6px 7px 6px 12px}
.a-chip.on svg{display:block}
.a-own{display:contents}
.a-own>span{display:none}
.a-own[data-state="add"] .a-add,.a-own[data-state="typing"] .typing,.a-own[data-state="done"] .a-chip.on{display:inline-flex}
.a-add{position:relative;align-items:center;border:1.5px dashed var(--line);border-radius:999px;padding:6px 13px;font-size:14px;line-height:21px;color:var(--ink-soft)}
.caret{display:inline-block;width:1.5px;height:17px;background:var(--chip);margin-left:1px;animation:a-caret 1s steps(1) infinite}
@keyframes a-caret{50%{opacity:0}}
.a-together{align-self:center;display:flex;align-items:center;gap:7px;margin-top:10px;font-size:15px;font-weight:500;color:var(--accent-ink)}
.a-together svg{width:14px;height:14px;fill:currentColor;stroke:none}
.a-moods{display:flex;flex-direction:column;gap:4px;margin:4px -16px 0}
.a-mrow{position:relative;display:flex;align-items:center;gap:14px;height:56px;border-radius:18px;padding:0 16px;font-size:17px;transition:background .25s}
.a-mrow>i{width:14px;height:14px;border-radius:7px;flex:none}
.a-mrow>span{flex:1}
.a-mrow>svg{width:20px;height:20px;stroke:var(--m5);stroke-width:2.6;opacity:0}
.a-mrow.on{background:var(--lime-soft);font-weight:600;color:var(--lime-ink)}
.a-mrow.on>svg{opacity:1}
.m5{background:var(--m5)}.m4{background:var(--m4)}.m3{background:var(--m3)}.m2{background:var(--m2)}
.a-saved{display:flex;align-items:center;justify-content:center;font:500 27px/31px Unbounded,sans-serif;letter-spacing:-.8px}
.a-month{padding:70px 22px 40px;display:flex;flex-direction:column;gap:18px}
.a-month-head{display:flex;align-items:flex-end;justify-content:space-between}
.a-month-head div{font:500 27px/31px Unbounded,sans-serif;letter-spacing:-.8px}
.a-month-head span{font-size:14px;color:var(--ink-soft)}
.a-cal{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;border:1px solid var(--line);border-radius:22px;background:var(--paper);padding:16px 14px}
.a-cal i{height:34px;display:flex;align-items:center;justify-content:center;font-style:normal}
.a-cal i.h{height:18px;font-size:12px;color:var(--ink-faint)}
.a-cal b{width:12px;height:12px;border-radius:50%}
.a-cal b.later{border:1.5px solid var(--line)}
.a-cal .today b{border:1.5px dashed var(--ink-faint);transition:all .45s var(--ease)}
.a-month.has-day .today b{width:30px;height:30px;border:0;background:radial-gradient(circle,var(--m4) 0 7px,var(--lime) 7.5px)}
.a-sub{font:500 21px/25px Unbounded,sans-serif;letter-spacing:-.4px;margin-top:6px}
.a-ebars{display:flex;flex-direction:column;gap:14px}
.a-ebar>div{display:flex;align-items:baseline;justify-content:space-between;margin-bottom:7px}
.a-ebar>div>span{font-size:15px;line-height:24px}
.a-ebar em{display:none;margin-left:8px;font-style:normal;font-size:12px;line-height:18px;background:var(--lime);color:#16181D;border-radius:999px;padding:0 8px}
.a-month.plus .a-ebar em{display:inline-block;animation:a-plus .35s var(--ease) both}
@keyframes a-plus{from{opacity:0;transform:translateY(6px)}}
.a-ebar b{font:500 15px/19px Unbounded,sans-serif;color:var(--ink-soft);font-variant-numeric:tabular-nums}
.a-ebar s,.a-ebar u{text-decoration:none}
.a-ebar u{display:none}.a-month.plus .a-ebar u{display:inline}.a-month.plus .a-ebar s{display:none}
.a-track{display:block;height:8px;border-radius:4px;background:var(--line);overflow:hidden}
.a-track span{display:block;height:100%;border-radius:4px;background:var(--chip);width:calc(var(--a) / 7 * 100%);transition:width .6s var(--ease)}
.a-month.plus .a-track span{width:calc(var(--b) / 7 * 100%)}
.a-me{padding:70px 22px 0}
.a-box{border:1px solid var(--line);background:var(--paper);border-radius:22px;padding:0 20px;margin-bottom:22px}
.a-box+.a-box{margin-bottom:14px}
.a-row{display:flex;align-items:center;justify-content:space-between;gap:14px;min-height:52px;padding:17px 0}
.a-row>span:first-child{flex:1;display:flex;flex-direction:column;gap:3px}
.a-row b{font-weight:400;font-size:16px;line-height:24px}
.a-row em{font-style:normal;font-size:13px;line-height:21px;color:var(--ink-faint)}
.a-row em.on,.a-me.locked .a-row em.off{display:none}
.a-me.locked .a-row em.on{display:block}
.a-pill{border:1.5px solid var(--ink);border-radius:999px;padding:10px 18px;font-size:14px;line-height:21px;white-space:nowrap}
.a-switch{position:relative;flex:none;width:51px;height:31px;border-radius:16px;background:var(--line);transition:background .25s}
.a-switch>i:first-child{position:absolute;top:2px;left:2px;width:27px;height:27px;border-radius:14px;background:#fff;box-shadow:0 3px 8px rgba(0,0,0,.15),0 1px 1px rgba(0,0,0,.16);transition:left .25s var(--ease)}
.a-me.locked .a-switch{background:var(--accent)}
.a-me.locked .a-switch>i:first-child{left:22px}
.a-note{margin:0 20px;font-size:13px;line-height:19px;color:var(--ink-faint)}

/* hero */
.hero{min-height:calc(100svh - var(--head));padding-block:32px;align-items:center}
.hero-text{grid-column:1/5;display:flex;flex-direction:column;gap:24px}
.hero h1{font-size:clamp(34px,3.2vw,46px);letter-spacing:-.03em}
.hero-phone{grid-column:5/9}
.hero-store{grid-column:10/13;display:flex;flex-direction:column;align-items:flex-start;gap:20px}
.hero-store hr{align-self:stretch;border:0;border-top:1px solid var(--line);margin:0}
.qr-block{display:flex;flex-direction:column;gap:10px}
.hero-text,.hero-store{animation:rise .6s var(--ease) both}.hero-store{animation-delay:.1s}
.hero-phone{animation:rise .8s .12s var(--ease) both}
@keyframes rise{from{opacity:0;transform:translateY(14px)}}
@media (prefers-reduced-motion: reduce){.hero-text,.hero-store,.hero-phone,.hl::before{animation:none}}

/* the evening */
.problem{padding-block:clamp(96px,11vw,160px)}
.problem>div{grid-column:2/11;display:flex;flex-direction:column;gap:26px}
.problem h2{font-size:clamp(28px,3.3vw,46px);letter-spacing:-.03em;line-height:1.14}
.problem .lede{font-size:clamp(18px,1.7vw,24px);max-width:34em}

/* the demo */
.demo{position:relative}
.stage{align-items:center}
.demo-text{grid-column:1/5;display:flex;flex-direction:column;gap:22px}
.texts{position:relative;min-height:250px}
.st{display:flex;flex-direction:column;gap:18px}
.st .k{font-size:14px;letter-spacing:.1em;text-transform:uppercase;color:var(--ink-soft)}
.st h3{font-size:clamp(28px,2.6vw,38px);letter-spacing:-.03em;line-height:1.12}
.st p{color:var(--ink-soft);max-width:26em}
.demo-phone{grid-column:5/9}
.tilt{transform-origin:50% 80%;will-change:transform}
.demo-aside{grid-column:9/13;display:flex;flex-direction:column;align-items:flex-start;gap:44px;padding-left:32px}
.pops{position:relative;min-height:200px;width:100%}
.pop{width:250px;border-radius:22px;background:var(--paper);border:1px solid var(--line);box-shadow:var(--card-shadow);padding:16px 18px;display:flex;flex-direction:column;gap:10px;font-size:14px;line-height:20px;color:var(--ink-soft)}
.pop b{font-size:15px;color:var(--ink)}
.pop b.quote{font-weight:400;line-height:23px}
.pop small{font-size:12px;line-height:16px;color:var(--ink-faint)}
.pop-kick{font-size:12px;line-height:16px;letter-spacing:.1em;text-transform:uppercase;color:var(--ink-faint)}
.pop-row{display:flex;align-items:center;gap:10px}
.pop-app{width:30px;height:30px;border-radius:8px;background:var(--panel);display:flex;align-items:center;justify-content:center}
.pop-app .a-mark{width:18px;height:10px;fill:none;stroke:#D7F26B;stroke-width:4;stroke-linecap:round}
.pop-app .a-mark circle{display:none}
.pop-live{display:flex;align-items:center;gap:8px;font-size:13px}
.pop-live::before{content:"";width:8px;height:8px;border-radius:4px;background:var(--m5)}
.pop-chip{align-self:flex-start;border:1.5px solid var(--chip);border-radius:999px;padding:7px 12px;background:color-mix(in srgb,var(--chip) 14%,transparent);color:var(--chip);font-weight:500;font-size:16px;line-height:21px}
.pop-count{display:flex;align-items:baseline;justify-content:space-between;font-size:16px;color:var(--ink)}
.pop-count b{font:500 26px Unbounded,sans-serif}
.pop-count em{font:400 13px "IBM Plex Sans",sans-serif;vertical-align:4px;margin-left:6px;background:var(--lime);color:#16181D;border-radius:999px;padding:1px 7px}
.pop-track{display:block;height:8px;border-radius:4px;background:var(--line);overflow:hidden}.pop-track span{display:block;height:100%;width:100%;background:var(--chip)}
.pop-face{width:44px;height:44px;border-radius:12px;background:var(--panel);color:var(--on-panel);display:flex;align-items:center;justify-content:center;flex:none}
.pop-face svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round}
.pop-lock{display:flex;flex-direction:column}
.prog .count{font:500 15px Unbounded,sans-serif;font-variant-numeric:tabular-nums;margin-bottom:8px}
.prog .count span{color:var(--ink-faint)}
.prog ol{position:relative;list-style:none;margin:0;padding:0}
.prog ol::before{content:"";position:absolute;left:5px;top:16px;bottom:16px;width:2px;background:var(--line)}
.prog a{position:relative;display:flex;align-items:center;gap:12px;height:34px;text-decoration:none;font-size:14px;color:var(--ink-faint);transition:color .3s}
.prog a i{width:8px;height:8px;margin-left:2px;border-radius:50%;background:var(--line);transition:all .3s var(--ease)}
.prog li.done a i{background:var(--ink)}
.prog li.on a{color:var(--ink);font-weight:600}
.prog li.on a i{width:12px;height:12px;margin-left:0;background:var(--ink);box-shadow:0 0 0 4px var(--lime)}
.js .demo{height:calc(5 * 100svh)}
.js .stage{position:sticky;top:var(--head);height:calc(100svh - var(--head))}
.js .st,.js .pop{position:absolute;left:0;top:0;opacity:0;visibility:hidden;transform:translateY(24px);transition:opacity .5s var(--ease),transform .5s var(--ease),visibility 0s .5s}
.js .st{right:0}
.js .st.past{transform:translateY(-24px)}
.js .st.on{opacity:1;visibility:visible;transform:none;transition:opacity .5s var(--ease),transform .5s var(--ease)}
.js .pop{transform:translateX(-70px) scale(1);transform-origin:left center}
.js .pop.on{opacity:1;visibility:visible;transform:translateX(0) scale(1.1);transition:opacity .5s var(--ease),transform .5s var(--ease)}
html:not(.js) .demo{padding-block:48px}
html:not(.js) .st{margin-bottom:36px}
html:not(.js) .pops,html:not(.js) .prog{display:none}
html:not(.js) .demo .a-scr[data-scene="home"]{opacity:1;visibility:visible;transform:none}
@media (prefers-reduced-motion: reduce){.js .st,.js .pop,.js .st.past,.js .pop.on,.a-scr,.a-scr.rise{transform:none!important;transition:opacity .2s linear,visibility 0s .2s}.js .st.on,.js .pop.on,.a-scr.on{transition:opacity .2s linear}.a-rec .ring,.a-bars i,.caret,.a-proc-title i{animation:none}.a-tap.go{animation:none}.prog a,.prog a i,.a-chip,.a-mrow,.a-switch,.a-switch>i:first-child,.a-track span,.a-cal .today b{transition:none}}

/* also in Vidlun */
.bento{padding-block:clamp(96px,10vw,150px) 0}
.bento h2,.faq-sec h2{font-size:clamp(28px,3vw,44px);letter-spacing:-.03em}
.bento-grid{list-style:none;margin:44px 0 0;padding:0;display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:24px}
.f{border-radius:26px;background:var(--paper);border:1px solid var(--line);padding:28px;display:flex;flex-direction:column;gap:8px;overflow:hidden;transition:transform .18s var(--ease)}
.f:hover{transform:translateY(-3px)}
.f h3{font-size:21px;line-height:1.25;letter-spacing:-.02em}
.f>p{font-size:16px;line-height:1.5;color:var(--ink-soft);margin-bottom:14px}
.f-wide{grid-column:span 7}.f-narrow{grid-column:span 5}.f-third{grid-column:span 4}
.f svg{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.f-search{display:flex;flex-direction:column;gap:12px;margin-top:auto}
.f-field{display:flex;align-items:center;gap:10px;height:46px;border-radius:999px;background:var(--line-soft);padding:0 16px;font-size:15px}
.f-field svg{width:16px;height:16px;color:var(--ink-soft)}
.f-result{border-radius:18px;border:1px solid var(--line);background:var(--canvas);padding:14px 16px;display:flex;flex-direction:column;gap:8px}
.f-result small{font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:var(--ink-faint)}
.f-result p{font-size:15px;line-height:23px}
.f-result mark{background:var(--lime);color:#16181D;border-radius:4px;padding:0 3px}
.f-result>span{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--ink-soft)}
.f-result>span svg{width:12px;height:12px;fill:currentColor;stroke:none}
.f-voice{border-radius:20px;background:var(--panel);color:var(--on-panel);padding:18px;display:flex;flex-direction:column;gap:14px;margin-top:auto}
.f-voice-top{display:flex;align-items:center;justify-content:space-between}
.f-voice small{font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:var(--on-panel-soft)}
.paid{font-size:12px;color:#16181D;background:var(--lime);border-radius:999px;padding:2px 9px}
.f-voice p{font-size:15px;line-height:22px}
.f-voice-play{display:flex;align-items:center;gap:12px}
.f-voice-play>span:first-child{width:40px;height:40px;border-radius:20px;background:var(--on-panel);color:var(--panel);display:flex;align-items:center;justify-content:center;flex:none}
.f-voice-play svg{width:14px;height:14px;fill:currentColor;stroke:none}
.f-voice-bars{flex:1;display:flex;align-items:center;gap:3px;height:32px}
.f-voice-bars i{flex:1;border-radius:2px;background:var(--on-panel-line)}.f-voice-bars i.on{background:var(--bar2)}
.f-seg{display:flex;gap:4px;padding:4px;border-radius:999px;background:var(--on-panel-line)}
.f-seg span{flex:1;text-align:center;padding:7px 0;border-radius:999px;font-size:13px;color:var(--on-panel-soft)}
.f-seg span.on{background:var(--on-panel);color:var(--panel)}
.f-any{display:flex;align-items:center;gap:16px;margin-top:auto}
.f-tile{width:112px;height:112px;border-radius:26px;background:var(--rec);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;box-shadow:0 12px 24px -12px rgba(22,24,29,.5)}
.f-tile .a-mic{width:26px;height:31px;stroke:#FBF7F0;stroke-width:2.6}
.f-tile small{font-size:12px;color:rgba(251,247,240,.75)}
.f-ways{display:flex;flex-direction:column;gap:8px}
.f-ways span{border:1px solid var(--line);border-radius:999px;padding:6px 12px;font-size:14px;background:var(--canvas)}
.f-affirm{display:flex;gap:10px;margin-top:auto}
.f-affirm i{width:48px;height:48px;border-radius:50%;box-shadow:0 6px 14px -8px rgba(22,24,29,.35)}
.f-affirm .a1{background:var(--a1)}.f-affirm .a2{background:var(--a2);border-radius:42% 58% 55% 45%/50% 45% 55% 50%}.f-affirm .a3{background:var(--a3)}.f-affirm .a4{background:var(--a4);border-radius:40% 60% 60% 40%/60% 40% 60% 40%}.f-affirm .a5{background:var(--a5)}
.f-ground{display:flex;align-items:center;gap:18px;margin-top:auto}
.f-ring{position:relative;width:100px;height:100px;flex:none}
.f-ring i{position:absolute;width:18px;height:18px;border-radius:50%;border:2px solid var(--m5)}
.f-ring i.on{background:var(--m5)}
.f-ground>span:last-child{display:flex;flex-direction:column;gap:4px;font-size:14px;line-height:20px;color:var(--ink-soft)}
.f-ground b{font:500 17px Unbounded,sans-serif;color:var(--ink)}
.f-ground small{font-size:13px;color:var(--ink-faint)}

/* privacy */
.panel{position:relative;isolation:isolate;overflow:hidden;background:var(--panel);color:var(--on-panel);border-radius:30px;padding:clamp(28px,5vw,64px);margin-top:clamp(96px,10vw,150px)}
.panel::before{content:"";position:absolute;right:-12%;bottom:-45%;width:min(62%,560px);aspect-ratio:1;border-radius:50%;background:radial-gradient(closest-side,var(--panel-glow),transparent);pointer-events:none;z-index:-1}
.panel h2{color:var(--on-panel);font-size:clamp(28px,3.6vw,48px);letter-spacing:-.03em}
.facts{list-style:none;margin:clamp(28px,4vw,44px) 0 0;padding:0;display:grid;grid-template-columns:repeat(3,1fr);gap:28px clamp(20px,3vw,40px)}
.facts li{border-top:1px solid var(--on-panel-line);padding-top:22px;min-width:0}
.facts svg{width:30px;height:30px;fill:none;stroke:var(--lime);stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round;margin-bottom:18px}
.facts p{font-family:Unbounded,"IBM Plex Sans",sans-serif;font-weight:500;font-size:clamp(17px,1.5vw,20px);line-height:1.45;letter-spacing:-.01em}

/* questions */
.faq-sec{padding-block:clamp(96px,10vw,150px) 0}
.faq-sec h2{grid-column:1/5}
.faq{grid-column:5/13;border-top:1px solid var(--line)}
.faq details{border-bottom:1px solid var(--line)}
.faq summary{cursor:pointer;list-style:none;min-height:64px;padding:18px 0;display:flex;justify-content:space-between;gap:16px;align-items:center;font-family:Unbounded,sans-serif;font-weight:500;font-size:clamp(17px,1.5vw,21px);line-height:1.3;letter-spacing:-.01em}
.faq summary::-webkit-details-marker{display:none}
.faq summary::after{content:"+";flex:none;width:36px;height:36px;border-radius:18px;border:1px solid var(--line);display:flex;align-items:center;justify-content:center;font:400 20px/1 "IBM Plex Sans",sans-serif;color:var(--ink);transition:transform .2s var(--ease)}
.faq details[open] summary::after{transform:rotate(45deg)}
.faq details p{padding-bottom:22px;color:var(--ink-soft);max-width:46em}

/* the closing call */
.end{padding-block:clamp(96px,10vw,150px) clamp(64px,8vw,120px)}
.end-card{border-radius:30px;background:var(--paper);border:1px solid var(--line);padding:clamp(28px,5vw,72px) clamp(22px,4.5vw,64px);display:grid;grid-template-columns:minmax(0,1fr) auto;gap:32px 48px;align-items:center}
.end h2{font-size:clamp(34px,4vw,56px);letter-spacing:-.03em}
.end-card p{margin-top:18px;color:var(--ink-soft)}
.end-store{display:flex;align-items:center;gap:22px}
footer{display:flex;flex-wrap:wrap;gap:10px 28px;padding-block:0 56px;font-size:15px;color:var(--ink-faint)}
footer a{color:var(--ink-soft);text-decoration:none}
footer a:hover{color:var(--ink)}
footer .made{margin-right:auto;order:-1}
.bar{position:fixed;left:12px;right:12px;bottom:max(12px,env(safe-area-inset-bottom));z-index:30;display:none;align-items:center;justify-content:center;gap:10px;height:54px;border-radius:999px;background:var(--ink);color:var(--canvas);font-weight:500;font-size:17px;text-decoration:none;box-shadow:0 12px 30px -10px rgba(22,24,29,.45);transform:translateY(140%);transition:transform .3s var(--ease)}

/* 1079 and narrower: the store moves under the words, the demo's aside under its text */
@media (max-width:1079px){
.hero{grid-template-rows:auto auto;row-gap:28px}
.hero-text{grid-column:1/7;align-self:end}
.hero-store{grid-column:1/7;grid-row:2;align-self:start}
.hero-phone{grid-column:7/13;grid-row:1/3}
.demo-text{grid-column:1/7;align-self:end}
.demo-aside{grid-column:1/7;grid-row:2;align-self:start;padding-left:0;gap:20px}
.demo-phone{grid-column:7/13;grid-row:1/3}
.js .stage{grid-template-rows:1fr 1fr}
.pops{min-height:150px}
.prog{display:none}
.f-wide,.f-narrow{grid-column:span 6}.f-third{grid-column:span 6}.f-third:last-child{grid-column:span 12}
.faq-sec h2,.faq{grid-column:1/13}.faq{margin-top:24px}
.facts{grid-template-columns:1fr}
}

/* phones: one column, the demo's phone over a card of its step, the store button at the bottom */
@media (max-width:760px){
.g{display:block}
.hero-text,.hero-store,.demo-text,.demo-aside,.demo-phone{align-self:stretch}
.hero{min-height:0;padding-block:20px 0;display:flex;flex-direction:column;gap:22px;overflow:hidden}
.hero h1{font-size:clamp(34px,10vw,42px)}
.hero-store{gap:16px}.hero-store .badge{align-self:stretch;justify-content:center}
.qr-block,.hero-store hr{display:none}
.minifacts{flex-direction:row;flex-wrap:wrap;gap:8px 16px}
.hero-store{order:2}
.hero-phone{order:3;margin-bottom:-170px}
.hero-phone .phone{--s:.62}
.problem{padding-block:96px}
.js .demo{height:calc(5 * 88svh)}
.js .stage{display:flex;flex-direction:column;align-items:stretch;gap:10px;padding:10px 0 84px}
.demo-text{order:3;flex:1;min-height:0;border-radius:24px;background:var(--paper);border:1px solid var(--line);box-shadow:0 18px 40px -24px rgba(22,24,29,.4);padding:16px 18px}
.demo-text .eyebrow{display:none}
.texts{min-height:0;height:100%}
.st{gap:6px}.st .k{font-size:12px}.st h3{font-size:23px}.st p{font-size:16px;line-height:1.5}
.demo-phone{order:2;display:flex;justify-content:center}
.demo-aside{order:1;padding:0;gap:0;display:block}
.pops{display:none}
.prog{display:block}
.prog .count{display:none}
.prog ol{display:flex;justify-content:center;gap:4px}
.prog ol::before{display:none}
.prog a{width:28px;height:28px;justify-content:center;gap:0}
.prog a span{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
html:not(.js) .demo-text{border:0;box-shadow:none;background:none;padding:0}
.bento-grid{display:flex;flex-direction:column;gap:16px}
.end-card{grid-template-columns:1fr}
.end-store .qr{display:none}
.end-store .badge{flex:1;justify-content:center}
.bar{display:flex}
.past-hero:not(.at-end) .bar{transform:none}
footer{padding-bottom:96px}
}
`;

// ---------------------------------------------------------------- scripts

const THEME_SCRIPT = `
(function(){var d=document.documentElement,key='vidlun-theme';
function stored(){try{return localStorage.getItem(key)||'system'}catch(e){return 'system'}}
function apply(t){if(t==='system'){delete d.dataset.theme}else{d.dataset.theme=t}
document.querySelectorAll('.theme button').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.set===t))});}
window.vidlunTheme=function(t){try{localStorage.setItem(key,t)}catch(e){}apply(t)};
apply(stored());
})();`;

/**
 * The demo, walked by the scroll and never driving it: the stage is pinned,
 * and where the page is decides which screen the phone shows and how far
 * along it is. Each of the five steps owns an equal stretch of the section,
 * and inside it a stretch of the app's own timeline (milliseconds of a
 * twenty-five-second walk through the flow), so a tap or a typed letter
 * lands at the same place every time.
 *
 * The phone is sized from the stage's own height, not the window's: on a
 * phone the browser's bars fold away as the page scrolls, which grows the
 * window but not the stage (100svh), and a phone sized from the window
 * pushed the step's text out of its card. On a phone the card also keeps
 * room for the tallest of the five steps, so no step overflows it.
 */
const DEMO_SCRIPT = `
(function(){var d=document.documentElement,demo=document.querySelector('.demo');if(!demo)return;
var stage=demo.querySelector('.stage'),app=demo.querySelector('.app'),tilt=demo.querySelector('.tilt');
var texts=demo.querySelectorAll('.st'),pops=demo.querySelectorAll('.pop'),marks=demo.querySelectorAll('.prog li'),count=demo.querySelector('.count b');
var R=[[0,1900],[2300,8900],[8900,20200],[20200,22600],[22600,25000]];
var S={home:[0,2300],rec:[2300,7600],proc:[7600,8900],words:[8900,11400],feel:[11400,16800],mood:[16800,19000],saved:[19000,20200],month:[20200,22600],me:[22600,1e9]};
var TAPS={rec:1500,done:7050,next1:10850,tired:12300,calm:13100,add:13900,next2:16150,good:17600,save:18450,lock:23700};
var scenes={},taps={};
app.querySelectorAll('[data-scene]').forEach(function(e){scenes[e.dataset.scene]=e});
app.querySelectorAll('[data-tap]').forEach(function(e){taps[e.dataset.tap]=e});
var q=function(s){return app.querySelector(s)};
var timer=q('.a-timer'),own=q('.a-own'),typed=q('.a-own-text'),moodBtn=q('.a-mood-btn'),rows=app.querySelectorAll('.a-mrow'),month=q('.a-month'),me=scenes.me;
var tired=q('[data-chip="tired"]'),calm=q('[data-chip="calm"]'),word=own.dataset.word;
var still=window.matchMedia('(prefers-reduced-motion: reduce)');
var last={};
function set(k,v,f){if(last[k]!==v){last[k]=v;f(v)}}
function render(t,i){
Object.keys(S).forEach(function(k){set('s'+k,t>=S[k][0]&&t<S[k][1],function(v){scenes[k].classList.toggle('on',v)})});
Object.keys(TAPS).forEach(function(k){set('t'+k,t>=TAPS[k]-300&&t<TAPS[k]+300,function(v){var e=taps[k];if(v&&e&&!still.matches){e.classList.remove('go');void e.offsetWidth;e.classList.add('go')}})});
var secs=t>=S.rec[0]&&t<S.rec[1]?Math.min(24,Math.floor((t-S.rec[0])/4700*24)):0;
set('timer',secs,function(v){timer.textContent='0:'+(v<10?'0':'')+v});
set('tired',t>=TAPS.tired+120,function(v){tired.classList.toggle('on',v);moodBtn.classList.toggle('dim',!v)});
set('calm',t>=TAPS.calm+120,function(v){calm.classList.toggle('on',v)});
set('own',t<TAPS.add+200?'add':t<TAPS.next2?'typing':'done',function(v){own.dataset.state=v});
var from=TAPS.add+350;
set('typed',t<from?0:Math.max(0,Math.min(word.length,Math.floor((t-from)/190)+1)),function(v){typed.textContent=word.slice(0,v)});
set('mood',t>=TAPS.good+120?1:2,function(v){rows.forEach(function(r,k){r.classList.toggle('on',k===v)})});
set('day',t>=S.month[0]+500,function(v){month.classList.toggle('has-day',v)});
set('plus',t>=S.month[0]+1000,function(v){month.classList.toggle('plus',v)});
set('lock',t>=TAPS.lock+150,function(v){me.classList.toggle('locked',v)});
set('step',i,function(v){texts.forEach(function(e,k){e.classList.toggle('on',k===v);e.classList.toggle('past',k<v)});
pops.forEach(function(e,k){e.classList.toggle('on',k===v)});
marks.forEach(function(e,k){e.classList.toggle('on',k===v);e.classList.toggle('done',k<v)});
if(count)count.textContent='0'+(v+1)});
}
function top(){return parseFloat(getComputedStyle(stage).top)||0}
function frame(){var r=demo.getBoundingClientRect(),h=top(),total=demo.offsetHeight-stage.offsetHeight;
var p=Math.max(0,Math.min(1,(h-r.top)/total)),i=Math.min(4,Math.floor(p*5)),f=p*5-i;
render(r.top>h?0:R[i][0]+f*(R[i][1]-R[i][0]),i);
if(!still.matches){var e=Math.max(0,Math.min(1,(innerHeight-r.top)/(innerHeight-h)));
tilt.style.transform='translateY('+Math.round((1-e)*90)+'px) rotate('+(-5*Math.sin(Math.PI*e)).toFixed(2)+'deg)'}else{tilt.style.transform=''}}
function size(){var H=stage.clientHeight,wide=innerWidth>760,s;
if(wide){s=Math.max(.5,Math.min(.78,(H-64)/864))}else{
var c=getComputedStyle(stage),cc=getComputedStyle(demo.querySelector('.demo-text')),tall=0;
texts.forEach(function(e){tall=Math.max(tall,e.offsetHeight)});
var room=H-parseFloat(c.paddingTop)-parseFloat(c.paddingBottom)-2*(parseFloat(c.rowGap)||0)-demo.querySelector('.demo-aside').offsetHeight
-tall-parseFloat(cc.paddingTop)-parseFloat(cc.paddingBottom)-2-20;
s=Math.max(.36,Math.min(.56,room/844))}
demo.querySelector('.phone').style.setProperty('--s',s.toFixed(3));
var hero=document.querySelector('.hero-phone .phone');if(hero)hero.style.setProperty('--s',wide?s.toFixed(3):'');}
var busy=false;
addEventListener('scroll',function(){if(!busy){busy=true;requestAnimationFrame(function(){busy=false;frame()})}},{passive:true});
addEventListener('resize',function(){size();frame()});
marks.forEach(function(e,k){e.querySelector('a').addEventListener('click',function(ev){ev.preventDefault();
var r=demo.getBoundingClientRect(),total=demo.offsetHeight-stage.offsetHeight;
window.scrollTo({top:scrollY+r.top-top()+Math.ceil(k/5*total)+2,behavior:still.matches?'auto':'smooth'})})});
var hero=document.querySelector('.hero'),end=document.querySelector('.end');
if('IntersectionObserver' in window){new IntersectionObserver(function(en){d.classList.toggle('past-hero',!en[0].isIntersecting)},{rootMargin:'-80px 0px 0px 0px'}).observe(hero);
new IntersectionObserver(function(en){d.classList.toggle('at-end',en[0].isIntersecting)}).observe(end)}
size();frame();
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){size();frame()});
})();`;

// ---------------------------------------------------------------- the page

function page(lang) {
  const c = COPY[lang];
  const legal = (name) => (lang === 'en' ? `/${name}-en` : `/${name}`);
  const themeControl = `<div class="theme" role="group" aria-label="${escape(c.theme.label)}">
      <button type="button" data-set="system" aria-pressed="true" onclick="vidlunTheme('system')" title="${escape(c.theme.system)}">${THEME_ICONS.system}<span>${escape(c.theme.system)}</span></button>
      <button type="button" data-set="light" aria-pressed="false" onclick="vidlunTheme('light')" title="${escape(c.theme.light)}">${THEME_ICONS.light}<span>${escape(c.theme.light)}</span></button>
      <button type="button" data-set="dark" aria-pressed="false" onclick="vidlunTheme('dark')" title="${escape(c.theme.dark)}">${THEME_ICONS.dark}<span>${escape(c.theme.dark)}</span></button>
    </div>`;
  const qr = `<div class="qr">${QR}</div>`;
  const steps = c.demo.steps;

  const body = `<script>document.documentElement.classList.add('js')</script>
<a class="skip" href="#main">${escape(c.skip)}</a>
<header class="top"><div class="wrap top-in">
  <a class="brand" href="${lang === 'en' ? '/en' : '/'}">Vidlun</a>
  <div class="tools">
    <a class="lang" href="${c.otherHref}" hreflang="${c.otherLang}" lang="${c.otherLang}">${escape(c.otherLabel)}</a>
    ${themeControl}
    <a class="dl" href="${APP_STORE}">${escape(c.download)}</a>
  </div>
</div></header>
<main id="main" class="wrap">
  <section class="hero g">
    <div class="hero-text">
      <h1>${headline(c.hero.title, c.hero.mark)}</h1>
      <p class="lede">${escape(c.hero.sub)}</p>
    </div>
    <div class="hero-phone glow">${phone(c.hero.alt, homeScreen(c.app, false))}</div>
    <div class="hero-store">
      <div class="qr-block">${qr}<p class="qr-hint">${escape(c.hero.qr)}</p></div>
      ${badge(c)}
      <hr>
      <ul class="minifacts">${c.hero.facts.map((fact) => `<li>${escape(fact)}</li>`).join('')}</ul>
    </div>
  </section>

  <section class="problem g">
    <div>
      <p class="eyebrow">${escape(c.problem.kicker)}</p>
      <h2>${escape(c.problem.title)}</h2>
      <p class="lede">${escape(c.problem.body)}</p>
    </div>
  </section>

  <section class="demo" id="how">
    <div class="stage g">
      <div class="demo-text">
        <p class="eyebrow">${escape(c.demo.kicker)}</p>
        <div class="texts">
          ${steps.map((step, i) => `<article class="st${i === 0 ? ' on' : ''}"><p class="k">${escape(step.kicker)}</p><h3>${escape(step.title)}</h3><p>${escape(step.body)}</p></article>`).join('\n          ')}
        </div>
      </div>
      <div class="demo-phone glow"><div class="tilt">${phone(c.demo.alt, liveScreens(c.app))}</div></div>
      <div class="demo-aside">
        <div class="pops" aria-hidden="true">${steps.map((_, i) => `<div class="pop${i === 0 ? ' on' : ''}">${pop(c, i)}</div>`).join('')}</div>
        <nav class="prog" aria-label="${escape(c.demo.kicker)}">
          <p class="count"><b>01</b> <span>/ 05</span></p>
          <ol>${steps.map((step, i) => `<li${i === 0 ? ' class="on"' : ''}><a href="#how"><i></i><span>${escape(step.label)}</span></a></li>`).join('')}</ol>
        </nav>
      </div>
    </div>
  </section>

  <section class="bento" id="features">
    <h2>${escape(c.bento.title)}</h2>
    ${bento(c)}
  </section>

  <section class="panel" id="privacy">
    <h2>${escape(c.privacy.title)}</h2>
    <ul class="facts">
      ${c.privacy.points.map((text, i) => `<li>${FACTS[i]}<p>${escape(text)}</p></li>`).join('\n      ')}
    </ul>
  </section>

  <section class="faq-sec g" id="faq">
    <h2>${escape(c.faq.title)}</h2>
    <div class="faq">
      ${c.faq.items.map((item, i) => `<details${i === 0 ? ' open' : ''}><summary>${escape(item.q)}</summary><p>${escape(item.a)}</p></details>`).join('\n      ')}
    </div>
  </section>

  <section class="end">
    <div class="end-card">
      <div><h2>${headline(c.end.title, c.end.mark)}</h2><p>${escape(c.end.sub)}</p></div>
      <div class="end-store">${qr}${badge(c)}</div>
    </div>
  </section>
</main>
<footer class="wrap">
  <span class="made">${escape(c.footer.made)}</span>
  <a href="${legal('terms')}">${escape(c.footer.terms)}</a>
  <a href="${legal('privacy')}">${escape(c.footer.privacy)}</a>
  <a href="${legal('support')}">${escape(c.footer.support)}</a>
  <a href="mailto:support@vidlun.app">support@vidlun.app</a>
</footer>
<a class="bar" href="${APP_STORE}">${escape(c.badge)}</a>
<script>${THEME_SCRIPT}</script>
<script>${DEMO_SCRIPT}</script>`;

  const canonical = lang === 'en' ? `${SITE}/en` : `${SITE}/`;
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'Vidlun',
    operatingSystem: 'iOS',
    applicationCategory: 'LifestyleApplication',
    description: c.description,
    url: canonical,
    installUrl: APP_STORE,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    inLanguage: [lang === 'en' ? 'en' : 'uk'],
    image: `${SITE}/og/og-${lang}.jpg?v=${OG_VERSION}`,
    screenshot: ['home', 'recording', 'turn-picker', 'detail', 'week'].map((name) => `${SITE}/shots/${lang}-${name}-light-640.jpg`),
    author: { '@type': 'Organization', name: 'Vidlun', url: SITE },
  });
  const fonts = 'https://fonts.googleapis.com/css2?family=Unbounded:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&display=swap';
  const full = `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${escape(c.title)}</title>
<meta name="description" content="${escape(c.description)}">
<link rel="canonical" href="${canonical}">
<link rel="alternate" hreflang="uk" href="${SITE}/">
<link rel="alternate" hreflang="en" href="${SITE}/en">
<link rel="alternate" hreflang="x-default" href="${SITE}/">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#FBF7F0">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#14161B">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Vidlun">
<meta property="og:title" content="${escape(c.title)}">
<meta property="og:description" content="${escape(c.description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${SITE}/og/og-${lang}.jpg?v=${OG_VERSION}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${escape(c.ogAlt)}">
<meta property="og:locale" content="${lang === 'en' ? 'en_US' : 'uk_UA'}">
<meta property="og:locale:alternate" content="${lang === 'en' ? 'uk_UA' : 'en_US'}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escape(c.title)}">
<meta name="twitter:description" content="${escape(c.description)}">
<meta name="twitter:image" content="${SITE}/og/og-${lang}.jpg?v=${OG_VERSION}">
<meta name="keywords" content="${escape(c.keywords)}">
<meta name="author" content="Vidlun">
<meta name="robots" content="index, follow">
<meta name="apple-itunes-app" content="app-id=6806530807">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-192.png" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${fonts}">
<style>${CSS}</style>
<script type="application/ld+json">${jsonLd}</script>
</head>
<body>
${body}
</body>
</html>
`;
  const previewFile = `<title>${escape(lang === 'en' ? 'Vidlun landing (EN)' : c.title)}</title>
<link rel="stylesheet" href="${fonts}">
<style>${CSS}</style>
${body.replace(/href="\/(en|privacy|terms|support)(-en)?(#[a-z0-9-]+)?"/g, (m) => m.replace('href="/', `href="${SITE}/`)).replace('href="/"', `href="${SITE}/"`)}`;
  return { full, previewFile };
}

// ---------------------------------------------------------------- the share image

/** The share image's own layout, on top of the page's stylesheet: 1200 × 630, nothing moving. */
const OG_CSS = `
*,*::before,*::after{animation:none!important;transition:none!important}
html,body.og{width:1200px;height:630px;overflow:hidden}
body.og{margin:0;padding:0;background:radial-gradient(circle at 6% 18%,rgba(215,242,107,.5),transparent 40%),radial-gradient(circle at 88% 74%,rgba(232,229,253,.95),transparent 46%),var(--canvas)}
.og-text{position:absolute;left:72px;top:58px;bottom:58px;width:660px;display:flex;flex-direction:column}
.og-brand{font:500 34px/1 Unbounded,sans-serif;letter-spacing:-.03em}
.og h1{margin-top:auto;font-size:68px;line-height:1.08;letter-spacing:-.035em}
.og-sub{margin-top:24px;max-width:590px;font-size:25px;line-height:1.45;color:var(--ink-soft)}
.og-foot{margin-top:auto;display:flex;align-items:center;gap:24px;font-size:22px;color:var(--ink-faint)}
.og-foot svg{height:54px;width:auto;fill:#000}
.og-phone{position:absolute;left:806px;top:50px;transform:rotate(-4deg);transform-origin:50% 0}
.og-phone .phone{--s:.76}
.og-phone.glow::before{width:640px;height:640px}
.og .a-rec .ring{opacity:.3;transform:scale(1.18)}
.og .a-rec .ring+.ring{opacity:.13;transform:scale(1.42)}
`;

/**
 * The share image as a page: the hero's headline beside the phone on its home
 * screen, for site/tools/og.py to render into site/og/og-<lang>.jpg. The fonts
 * are inlined and the theme fixed to light, because the renderer reads the
 * page from a file and would otherwise follow the Mac's own appearance.
 */
function ogPage(lang) {
  const c = COPY[lang];
  const face = (family, weight, file) => {
    const data = readFileSync(join(ROOT, 'assets', 'fonts', file)).toString('base64');
    return `@font-face{font-family:"${family}";font-weight:${weight};src:url(data:font/ttf;base64,${data}) format("truetype")}`;
  };
  const fonts = [
    face('Unbounded', 400, 'Unbounded-Regular.ttf'),
    face('Unbounded', 500, 'Unbounded-Medium.ttf'),
    face('IBM Plex Sans', 400, 'IBMPlexSans-Regular.ttf'),
    face('IBM Plex Sans', 500, 'IBMPlexSans-Medium.ttf'),
    face('IBM Plex Sans', 600, 'IBMPlexSans-SemiBold.ttf'),
  ].join('');
  return `<!doctype html>
<html lang="${lang}" data-theme="light">
<head><meta charset="utf-8"><style>${fonts}${CSS}${OG_CSS}</style></head>
<body class="og">
<div class="og-text">
  <div class="og-brand">Vidlun</div>
  <h1>${headline(c.hero.title, c.hero.mark)}</h1>
  <p class="og-sub">${escape(c.hero.sub)}</p>
  <div class="og-foot">${BADGE}<span>vidlun.app</span></div>
</div>
<div class="og-phone glow">${phone(c.hero.alt, homeScreen(c.app, false))}</div>
</body>
</html>
`;
}

const ogAt = process.argv.indexOf('--og');
if (ogAt !== -1) {
  const dir = process.argv[ogAt + 1];
  for (const lang of ['uk', 'en']) {
    writeFileSync(join(dir, `og-${lang}.html`), ogPage(lang));
  }
  process.exit(0);
}

rmSync(join(OUT, 'shots'), { recursive: true, force: true });
mkdirSync(join(OUT, 'shots'), { recursive: true });
// The screenshots no longer appear on the page; they stay for the structured data and the share images.
for (const file of readdirSync(join(ROOT, 'site', 'shots'))) {
  copyFileSync(join(ROOT, 'site', 'shots', file), join(OUT, 'shots', file));
}
copyFileSync(join(ROOT, 'site', '_headers'), join(OUT, '_headers'));
// Files that must sit at the root as they are: search-engine verification and the like.
for (const file of readdirSync(join(ROOT, 'site', 'static'))) {
  copyFileSync(join(ROOT, 'site', 'static', file), join(OUT, file));
}
for (const file of readdirSync(join(ROOT, 'site', 'icons'))) {
  copyFileSync(join(ROOT, 'site', 'icons', file), join(OUT, file));
}
mkdirSync(join(OUT, 'og'), { recursive: true });
for (const file of readdirSync(join(ROOT, 'site', 'og'))) {
  copyFileSync(join(ROOT, 'site', 'og', file), join(OUT, 'og', file));
}
writeFileSync(join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
const pages = [
  ['/', '/en', 'weekly', '1.0'],
  ['/privacy', '/privacy-en', 'monthly', '0.4'],
  ['/terms', '/terms-en', 'monthly', '0.4'],
  ['/support', '/support-en', 'monthly', '0.4'],
];
const today = new Date().toISOString().slice(0, 10);
const urls = pages.flatMap(([uk, en, freq, priority]) =>
  [uk, en].map(
    (path) => `  <url>
    <loc>${SITE}${path}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${freq}</changefreq>
    <priority>${priority}</priority>
    <xhtml:link rel="alternate" hreflang="uk" href="${SITE}${uk}"/>
    <xhtml:link rel="alternate" hreflang="en" href="${SITE}${en}"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}${uk}"/>
  </url>`,
  ),
);
writeFileSync(
  join(OUT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`,
);
for (const lang of ['uk', 'en']) {
  const { full, previewFile } = page(lang);
  const target = lang === 'en' ? 'en.html' : 'index.html';
  writeFileSync(join(OUT, target), full);
  process.stdout.write(`wrote legal/site/${target} (${(Buffer.byteLength(full) / 1024).toFixed(1)} KB)\n`);
  if (preview) {
    writeFileSync(join(ROOT, 'site', `preview-${lang}.html`), previewFile);
  }
}
