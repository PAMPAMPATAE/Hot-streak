import { MASCOTS, BOT_NAMES, LANE_COUNT, STAR_SPACES, FINISH_LINE } from './config.js';
import {
  setupNewRace,
  computeLiveStandings,
  applyDrawCardStep,
  buildRaceDeckFromRevealedAndSecret,
  applyTicketDecay,
  getSideBetRewards
} from './rules.js';
import { stepBotTurnsInSnapshot } from './bots.js';
import { initAuth, createRoomDoc, joinRoomDoc, updateRoomState, subscribeRoom } from './network.js';

let currentUser = null;
let gameMode = null;
let roomCode = null;
let unsubscribeRoom = null;
let localState = null;
let selectedTicketMode = 'safe';
let selectedSideBetRiskMode = 'safe';
let autoRaceTimer = null;
let autoAdvanceTimer = null;
let autoAdvanceCountdownTimer = null;
let autoAdvanceKey = null;
let hostBotBusy = false;
let isAnimatingStep = false;
let advancingRound = false;

const ROUND_POPUP_SECONDS = 5;

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
const getPlayerName = () => document.getElementById('input-player-name').value.trim() || 'ผู้เล่น_' + Math.floor(100 + Math.random() * 900);
const getMyId = () => (gameMode === 'local' ? 'human_1' : currentUser?.uid);
const isRoomHost = (state = localState) => gameMode === 'local' || Boolean(currentUser && state?.hostId === currentUser.uid);

function showView(name) {
  ['lobby', 'waiting', 'game'].forEach(v => document.getElementById(`view-${v}`).classList.toggle('hidden', v !== name));
  document.getElementById('btn-leave-room').classList.toggle('hidden', name === 'lobby');
}

function stopAutoRace() {
  if (autoRaceTimer) clearInterval(autoRaceTimer);
  autoRaceTimer = null;
  const btn = document.getElementById('btn-auto-race');
  if (btn) btn.textContent = '⏩ เล่นอัตโนมัติ';
}

function clearAutoAdvance() {
  if (autoAdvanceTimer) clearTimeout(autoAdvanceTimer);
  if (autoAdvanceCountdownTimer) clearInterval(autoAdvanceCountdownTimer);
  autoAdvanceTimer = null;
  autoAdvanceCountdownTimer = null;
  autoAdvanceKey = null;
}

function hideResultPopup() {
  clearAutoAdvance();
  document.getElementById('modal-round-result')?.classList.add('hidden');
}

function scrollToLeaderboard() {
  hideResultPopup();
  const board = document.getElementById('players-scoreboard');
  if (!board) return;
  board.scrollIntoView({ behavior: 'smooth', block: 'center' });
  board.classList.add('ring-2', 'ring-amber-400', 'rounded-2xl', 'p-2');
  setTimeout(() => {
    board.classList.remove('ring-2', 'ring-amber-400', 'rounded-2xl', 'p-2');
  }, 1800);
}

function setRacingControlsDisabled(disabled) {
  const drawBtn = document.getElementById('btn-draw-card');
  const autoBtn = document.getElementById('btn-auto-race');
  if (drawBtn) drawBtn.disabled = disabled;
  if (autoBtn) autoBtn.disabled = disabled;
}

function updatePhaseHud(state) {
  const phaseLabels = {
    INSERT_HAND: '1. เลือกการ์ดลับ',
    PICK_TICKET: '2. เลือกตั๋วมาสคอต',
    PICK_SIDEBET: '3. ทาย YES/NO',
    RACING: '4. กำลังแข่งขัน',
    RACE_RESULTS: 'สรุปผลรอบ (กำลังไปรอบถัดไป)',
    GAME_OVER: 'จบทัวร์นาเมนต์ (ดูตารางอันดับรวม)'
  };
  const hudPhase = document.getElementById('hud-phase');
  if (hudPhase) hudPhase.textContent = phaseLabels[state.phase] || state.phase;

  const activeStep =
    state.phase === 'INSERT_HAND' ? 1 :
    state.phase === 'PICK_TICKET' ? 2 :
    state.phase === 'PICK_SIDEBET' ? 3 : 4;

  [1, 2, 3, 4].forEach(n => {
    const pill = document.getElementById(`step-pill-${n}`);
    if (!pill) return;
    pill.className = n === activeStep
      ? 'px-3 py-2 rounded-xl bg-amber-500/20 border border-amber-400 text-amber-200'
      : n < activeStep
        ? 'px-3 py-2 rounded-xl bg-emerald-950/60 border border-emerald-700/60 text-emerald-300'
        : 'px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-400';
  });
}

function syncModeButtons() {
  const tSafe = document.getElementById('btn-tmode-safe');
  const tRisk = document.getElementById('btn-tmode-risk');
  const tDesc = document.getElementById('ticket-mode-desc');
  if (tSafe && tRisk && tDesc) {
    if (selectedTicketMode === 'safe') {
      tSafe.className = 'px-3 py-1 rounded-md text-xs font-bold bg-emerald-500 text-slate-950 transition';
      tRisk.className = 'px-3 py-1 rounded-md text-xs font-bold text-slate-400 hover:text-white transition';
      tDesc.className = 'text-emerald-300 ml-1';
      tDesc.textContent = 'Safe (จ่ายน้อยกว่า แต่ไม่ติดลบ)';
    } else {
      tRisk.className = 'px-3 py-1 rounded-md text-xs font-bold bg-rose-500 text-white transition';
      tSafe.className = 'px-3 py-1 rounded-md text-xs font-bold text-slate-400 hover:text-white transition';
      tDesc.className = 'text-rose-300 ml-1';
      tDesc.textContent = 'Risk (ได้เหรียญสูง แต่ที่ 3/4/DQ ติดลบ!)';
    }
  }

  const sbSafe = document.getElementById('btn-sbmode-safe');
  const sbRisk = document.getElementById('btn-sbmode-risk');
  const sbDesc = document.getElementById('sb-risk-desc');
  if (sbSafe && sbRisk && sbDesc) {
    if (selectedSideBetRiskMode === 'safe') {
      sbSafe.className = 'px-3 py-1 rounded-md text-xs font-bold bg-emerald-500 text-slate-950 transition';
      sbRisk.className = 'px-3 py-1 rounded-md text-xs font-bold text-slate-400 hover:text-white transition';
      sbDesc.className = 'text-emerald-300 ml-1';
      sbDesc.textContent = 'Safe: ถูกได้ตามฝั่งที่เหลือ (ผิดได้ $0)';
    } else {
      sbRisk.className = 'px-3 py-1 rounded-md text-xs font-bold bg-rose-500 text-white transition';
      sbSafe.className = 'px-3 py-1 rounded-md text-xs font-bold text-slate-400 hover:text-white transition';
      sbDesc.className = 'text-rose-300 ml-1';
      sbDesc.textContent = 'Risk: ถูกได้สูงตามฝั่งที่เหลือ (ผิด -$3!)';
    }
  }
}

async function commitState(nextState) {
  let prepared = nextState;
  if (gameMode === 'local') prepared = stepBotTurnsInSnapshot(prepared).state;
  localState = prepared;
  if (gameMode === 'local') renderGame(localState);
  else if (gameMode === 'online' && roomCode) await updateRoomState(roomCode, localState);
}

async function advanceToNextRound() {
  if (!localState || advancingRound || isAnimatingStep) return;
  if (localState.phase !== 'RACE_RESULTS' && localState.phase !== 'GAME_OVER') return;
  if (!isRoomHost(localState)) return;

  advancingRound = true;
  stopAutoRace();
  hideResultPopup();

  try {
    const isReset = localState.raceNumber >= 3;
    const nextRace = isReset ? 1 : localState.raceNumber + 1;
    const players = isReset
      ? localState.players.map(p => ({ ...p, money: 10 }))
      : localState.players;

    const nextState = setupNewRace({ ...localState, players }, nextRace);
    await commitState(nextState);
    document.getElementById('step-pill-1')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } finally {
    advancingRound = false;
  }
}

function showResultPopup(state) {
  const modal = document.getElementById('modal-round-result');
  if (!modal) return;

  const isGameOver = state.phase === 'GAME_OVER';
  const champion = [...state.players].sort((a, b) => b.money - a.money)[0];
  const reasonText =
    state.endReason === 'ALL_DQ' ? 'จบเพราะมาสคอตออกนอกสนามพร้อมกันหมด' :
    state.endReason === 'LAST_STANDING' ? 'จบเพราะเหลือมาสคอตในสนามเพียง 1 ตัว' :
    state.endReason === 'ALL_FALLEN' ? 'จบเพราะทุกตัวล้มครบ 3 รอบกอง' :
    `ผล YES/NO: ${state.activeSideBet?.flippedToYes ? 'YES' : 'NO'}`;

  document.getElementById('popup-result-emoji').textContent = isGameOver ? '👑' : '🏁';
  document.getElementById('popup-result-title').textContent = isGameOver
    ? '🏆 จบการแข่งขันทั้ง 3 รอบ!'
    : `สรุปรอบที่ ${state.raceNumber} / 3`;
  document.getElementById('popup-result-subtitle').textContent = isGameOver
    ? `แชมป์คือ ${champion.name} ($${champion.money})`
    : reasonText;

  document.getElementById('popup-podium-list').innerHTML = (state.podium || []).map((mid, idx) => {
    const m = MASCOTS.find(x => x.id === mid);
    const r = state.runners[mid];
    return `<div class="p-2.5 rounded-xl border border-slate-800 bg-slate-950 text-center">
      <div class="text-lg font-black">${m.bodyIcon}</div>
      <div class="text-xs font-bold ${m.labelColor}">${m.name}</div>
      <div class="text-[11px] font-black text-amber-300">${r?.dq ? '❌ DQ' : `ที่ ${idx + 1}`}</div>
    </div>`;
  }).join('');

  document.getElementById('popup-payout-breakdown').innerHTML = (state.lastPayouts || []).map(p => `
    <div class="p-2 rounded-lg bg-slate-900 border border-slate-800 flex justify-between gap-2">
      <span><b>${p.playerName}</b> • ${p.details.join(' | ')}</span>
      <span class="font-black text-amber-300 shrink-0">รวม $${p.newTotal}</span>
    </div>
  `).join('');

  const nextBtn = document.getElementById('btn-popup-next-race');
  const badge = document.getElementById('popup-countdown-badge');

  if (isGameOver) {
    clearAutoAdvance();
    badge.textContent = 'จบทัวร์นาเมนต์';
    nextBtn.textContent = '📊 ดูตารางอันดับรวม (Leaderboard)';
    nextBtn.classList.remove('hidden');
  } else {
    nextBtn.textContent = `➡️ ไปต่อรอบที่ ${state.raceNumber + 1} ทันที`;
    nextBtn.classList.toggle('hidden', !isRoomHost(state));

    const key = `${state.raceNumber}_${state.phase}`;
    if (autoAdvanceKey !== key) {
      clearAutoAdvance();
      autoAdvanceKey = key;
      let remaining = ROUND_POPUP_SECONDS;
      badge.textContent = isRoomHost(state) ? `ไปต่อใน ${remaining}s` : 'รอหัวหน้าห้อง...';

      if (isRoomHost(state)) {
        autoAdvanceCountdownTimer = setInterval(() => {
          remaining = Math.max(0, remaining - 1);
          badge.textContent = `ไปต่อใน ${remaining}s`;
        }, 1000);
        autoAdvanceTimer = setTimeout(() => {
          advanceToNextRound();
        }, ROUND_POPUP_SECONDS * 1000);
      }
    }
  }

  modal.classList.remove('hidden');
}

async function playSteppedCardAnimation(oldState, newState) {
  if (!oldState?.runners || !newState?.runners) {
    renderGame(newState);
    return;
  }

  const frames = [];
  const working = JSON.parse(JSON.stringify(oldState.runners));
  const target = newState.runners;

  const movingIds = Object.keys(target).filter(id => {
    const a = working[id];
    const b = target[id];
    return a && b && !b.dq && a.pos !== b.pos;
  });

  if (movingIds.length > 0) {
    let anyLeft = true;
    let safety = 0;
    while (anyLeft && safety < 15) {
      anyLeft = false;
      safety += 1;
      const highlights = [];

      movingIds.forEach(id => {
        const a = working[id];
        const b = target[id];
        if (a.pos < b.pos) {
          a.pos = Math.min(b.pos, a.pos + 1);
          anyLeft = true;
          highlights.push({ mascotId: id, laneIndex: b.laneIndex, pos: a.pos });
        } else if (a.pos > b.pos) {
          a.pos = Math.max(b.pos, a.pos - 1);
          anyLeft = true;
          highlights.push({ mascotId: id, laneIndex: b.laneIndex, pos: a.pos });
        }
        a.laneIndex = b.laneIndex;
        a.facing = b.facing;
      });

      if (anyLeft) {
        frames.push({ runners: JSON.parse(JSON.stringify(working)), highlights });
      }
    }
  }

  for (const frame of frames) {
    renderGame({ ...newState, phase: 'RACING', runners: frame.runners }, frame.highlights);
    await sleep(240);
  }

  renderGame(newState);
}

function renderLobbyMascots() {
  document.getElementById('lobby-mascots').innerHTML = MASCOTS.map(m => `
    <div class="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center gap-3">
      <div class="px-2.5 py-1.5 rounded-xl bg-gradient-to-br ${m.color} text-lg font-black shadow">${m.bodyIcon}</div>
      <div>
        <div class="text-sm font-bold ${m.labelColor}">${m.name} <span class="text-[10px] text-slate-400">เลน ${m.startLane + 1}</span></div>
        <div class="text-[11px] text-slate-400">เริ่มช่อง ${m.startPos}</div>
      </div>
    </div>
  `).join('');
}

function renderRaceTrack(state, highlights = []) {
  const runners = Object.values(state.runners);
  let html = '';
  for (let laneIdx = 0; laneIdx < LANE_COUNT; laneIdx++) {
    const inLane = runners.filter(r => !r.dq && r.laneIndex === laneIdx);
    let cells = '';
    for (let pos = 0; pos <= FINISH_LINE; pos++) {
      const isStar = STAR_SPACES.includes(pos) && pos < FINISH_LINE;
      const isFinish = pos === FINISH_LINE;
      const isHighlighted = highlights.some(h => h.laneIndex === laneIdx && h.pos === pos);
      const here = inLane.filter(r => r.pos === pos);
      const tokens = here.map(r => {
        const m = MASCOTS.find(x => x.id === r.id);
        const hopClass = highlights.some(h => h.mascotId === r.id && h.pos === pos) ? 'anim-step-hop' : '';
        return `<div class="mascot-body-token bg-gradient-to-br ${m.color} ${r.facing === -1 ? 'facing-back' : ''} ${r.fallen ? 'is-fallen' : ''} ${hopClass}">
          <span class="mascot-body-figure">${m.bodyIcon}</span>
          <span class="mascot-dir-tag">${r.fallen ? '💥 ล้ม' : r.facing === 1 ? '▶ ขวา' : '◀ ซ้าย'}</span>
        </div>`;
      }).join('');
      cells += `<div class="track-cell ${isStar ? 'star-cell' : ''} ${isFinish ? 'finish-cell' : ''} ${isHighlighted ? 'step-highlight' : ''} min-w-[66px] flex-1 flex-wrap gap-1">
        <span class="absolute top-0.5 left-1.5 text-[10px] font-bold ${isStar ? 'text-yellow-300' : 'text-slate-500'}">${isFinish ? '🏁' : isStar ? `${pos}⭐` : pos}</span>
        ${tokens}
      </div>`;
    }
    html += `<div class="bg-slate-950/90 border border-slate-800 rounded-xl p-2.5">
      <div class="mb-2"><span class="text-xs font-black px-2 py-0.5 rounded bg-slate-800 text-amber-300">เลน ${laneIdx + 1}</span></div>
      <div class="flex gap-1.5 min-w-[740px]">${cells}</div>
    </div>`;
  }
  document.getElementById('race-track-container').innerHTML = html;
}

function renderSpotlight(state) {
  const card = state.lastDrawnCard;
  const remaining = state.phase === 'RACING' ? state.raceDeck.length : state.visibleDeck.length;
  document.getElementById('spotlight-deck-pill').textContent = `กองแข่ง: ${remaining} ใบ`;
  const secretBadge = document.getElementById('spotlight-secret-badge');
  if (card) {
    const m = MASCOTS.find(x => x.id === card.mascotId);
    document.getElementById('spotlight-emoji').textContent = m ? m.bodyIcon : '🌐';
    document.getElementById('spotlight-title').textContent = card.title;
    document.getElementById('spotlight-desc').textContent = card.desc;
    secretBadge.classList.toggle('hidden', !card.isSecret);
    if (card.isSecret) secretBadge.textContent = `🤫 การ์ดลับจาก ${card.insertedByName}`;
  } else {
    document.getElementById('spotlight-emoji').textContent = '🃏';
    secretBadge.classList.add('hidden');
    document.getElementById('spotlight-title').textContent = 'พร้อมออกสตาร์ท!';
    document.getElementById('spotlight-desc').textContent = 'กด "เปิดการ์ดใบถัดไป" เพื่อดูการ์ดใบใหญ่ที่นี่';
  }
}

function renderWaitingRoom(state) {
  const isHost = Boolean(currentUser && state.hostId === currentUser.uid);
  document.getElementById('waiting-room-code').textContent = state.roomCode;
  document.getElementById('waiting-player-count').textContent = `${state.players.length}/8 คน`;
  document.getElementById('btn-add-online-bot').classList.toggle('hidden', !isHost);
  document.getElementById('host-controls').classList.toggle('hidden', !isHost);
  document.getElementById('non-host-msg').classList.toggle('hidden', isHost);
  document.getElementById('waiting-players-list').innerHTML = state.players.map(p => `
    <li class="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-sm">
      <span class="font-bold text-white">${p.name} ${p.id === state.hostId ? '👑' : ''} ${p.isBot ? '<span class="text-xs text-purple-300">(BOT)</span>' : ''}</span>
      <span class="text-xs text-emerald-400">พร้อม</span>
    </li>
  `).join('');
}

function renderGame(state, highlights = []) {
  const myId = getMyId();
  const me = state.players.find(p => p.id === myId) || state.players[0];

  updatePhaseHud(state);
  syncModeButtons();

  if (state.phase === 'RACE_RESULTS' || state.phase === 'GAME_OVER') {
    stopAutoRace();
    showResultPopup(state);
  } else {
    hideResultPopup();
  }

  document.getElementById('hud-race').textContent = state.raceNumber;
  document.getElementById('hud-double-badge').classList.toggle('hidden', state.raceNumber !== 3);
  document.getElementById('hud-visible-count').textContent = state.visibleDeck.length;
  document.getElementById('hud-my-money').textContent = me?.money ?? 10;
  document.getElementById('hud-deck-cycles').textContent = state.deckCycles || 0;
  document.getElementById('hud-burned-count').textContent = state.burnedCount;
  document.getElementById('hud-deck-count').textContent = state.phase === 'RACING' ? state.raceDeck.length : state.visibleDeck.length;
  document.getElementById('hud-discard-count').textContent = (state.discardPile || []).length;

  renderRaceTrack(state, highlights);
  renderSpotlight(state);

  const orderedIds = computeLiveStandings(state);
  const medals = ['🥇 ที่ 1', '🥈 ที่ 2', '🥉 ที่ 3', '4️⃣ ที่ 4'];
  document.getElementById('live-podium-grid').innerHTML = orderedIds.map((mid, idx) => {
    const m = MASCOTS.find(x => x.id === mid);
    const r = state.runners[mid];
    return `<div class="p-3 rounded-xl border border-slate-800 bg-slate-950/80 flex items-center justify-between">
      <div><div class="text-[11px] font-black text-amber-300">${medals[idx]}</div><div class="text-sm font-bold ${m.labelColor}">${m.emoji} ${m.name}</div></div>
      <div class="text-xs text-slate-300">${r.dq ? '❌ DQ' : `ช่อง ${r.pos} • เลน ${r.laneIndex + 1}`}</div>
    </div>`;
  }).join('');

  ['INSERT_HAND', 'PICK_TICKET', 'PICK_SIDEBET', 'RACING', 'RACE_RESULTS', 'GAME_OVER'].forEach(ph => {
    const idMap = {
      INSERT_HAND: 'panel-insert-hand',
      PICK_TICKET: 'panel-pick-ticket',
      PICK_SIDEBET: 'panel-pick-sidebet',
      RACING: 'panel-racing',
      RACE_RESULTS: 'panel-results',
      GAME_OVER: 'panel-results'
    };
    document.getElementById(idMap[ph]).classList.toggle('hidden', state.phase !== ph);
  });

  if (state.phase === 'INSERT_HAND') {
    document.getElementById('prep-visible-count').textContent = state.visibleDeck.length;
    document.getElementById('visible-deck-list').innerHTML = state.visibleDeck.map(c => `
      <div class="p-2.5 rounded-xl border border-slate-800 bg-slate-950 flex flex-col justify-between">
        <div class="text-xs font-bold text-white leading-snug">${c.title}</div>
        <div class="text-[10px] text-slate-400 mt-1 leading-snug">${c.desc || ''}</div>
      </div>
    `).join('');

    document.getElementById('my-hand-cards').innerHTML = (me?.hand || []).map(c => `
      <button data-card-id="${c.id}" class="hand-pick-btn text-left p-3 rounded-xl border ${me.insertedCard?.id === c.id ? 'border-purple-400 bg-purple-950/60' : 'border-slate-700 bg-slate-950'}">
        <div class="text-sm font-bold text-white">${c.title}</div>
        <div class="text-xs text-slate-400 mt-1">${c.desc}</div>
      </button>
    `).join('');

    document.querySelectorAll('.hand-pick-btn').forEach(btn => btn.addEventListener('click', async () => {
      if (me.insertedCard) return;
      const chosen = me.hand.find(c => c.id === btn.dataset.cardId);
      const players = state.players.map(p => p.id === myId ? { ...p, insertedCard: chosen } : p);
      const next = { ...state, players };
      if (next.players.every(p => p.insertedCard)) {
        next.phase = 'PICK_TICKET';
        next.turnIndex = 0;
      }
      await commitState(next);
    }));
  }

  if (state.phase === 'PICK_TICKET') {
    const isMyTurn = state.turnOrder[state.turnIndex] === myId;
    const multiplier = state.raceNumber === 3 ? 2 : 1;
    document.getElementById('ticket-turn-banner').textContent = isMyTurn ? '🔥 ตาของคุณเลือกตั๋ว!' : '⏳ รอผู้เล่นอื่น...';

    document.getElementById('betting-tickets-grid').innerHTML = state.tickets.map(t => {
      const m = MASCOTS.find(x => x.id === t.mascotId);
      const picks = t.pickCount || 0;
      const safePays = t.safePayouts.map(v => `$${v * multiplier}`).join(' / ');
      const riskPays = t.riskPayouts.map(v => {
        const val = v * multiplier;
        return val < 0 ? `-$${Math.abs(val)}` : `$${val}`;
      }).join(' / ');

      return `
        <button data-ticket-id="${t.id}" ${!isMyTurn ? 'disabled' : ''}
          class="ticket-pick-btn p-3 rounded-xl border text-left space-y-2 ${isMyTurn ? 'border-amber-500/60 bg-slate-950 hover:border-amber-300 cursor-pointer' : 'border-slate-800 bg-slate-950/60 opacity-75'}">
          <div class="flex items-center justify-between">
            <div class="text-sm font-bold ${m.labelColor}">${m.emoji} ${m.name}</div>
            <span class="text-[11px] px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-amber-300">เลือกแล้ว ${picks} คน</span>
          </div>
          <div class="grid grid-cols-2 gap-1.5 text-[11px]">
            <div class="p-1.5 rounded bg-slate-900 border border-slate-800 text-emerald-300">
              🛡️ SAFE: <strong>${safePays}</strong>
            </div>
            <div class="p-1.5 rounded bg-slate-900 border border-slate-800 text-rose-300">
              🔥 RISK: <strong>${riskPays}</strong>
            </div>
          </div>
        </button>`;
    }).join('');

    document.querySelectorAll('.ticket-pick-btn').forEach(btn => btn.addEventListener('click', async () => {
      const t = state.tickets.find(x => x.id === btn.dataset.ticketId);
      if (!t || !isMyTurn) return;
      const payoutSnapshot = { safePayouts: [...t.safePayouts], riskPayouts: [...t.riskPayouts] };
      const tickets = state.tickets.map(x => {
        if (x.id !== t.id) return x;
        const updated = { ...x, claimedByIds: [...(x.claimedByIds || []), myId], pickCount: (x.pickCount || 0) + 1 };
        applyTicketDecay(updated);
        return updated;
      });
      const players = state.players.map(p => p.id === myId ? { ...p, ticket: { ticketId: t.id, mascotId: t.mascotId, mode: selectedTicketMode, payoutSnapshot } } : p);
      const nextIdx = state.turnIndex + 1;
      const next = { ...state, tickets, players, turnIndex: nextIdx };
      if (nextIdx >= state.turnOrder.length) {
        next.phase = 'PICK_SIDEBET';
        next.turnIndex = 0;
      }
      await commitState(next);
    }));
  }

  if (state.phase === 'PICK_SIDEBET') {
    const isMyTurn = state.reverseTurnOrder[state.turnIndex] === myId;
    const multiplier = state.raceNumber === 3 ? 2 : 1;
    const sb = state.activeSideBet;
    const yesSnap = getSideBetRewards(sb, 'YES', selectedSideBetRiskMode);
    const noSnap = getSideBetRewards(sb, 'NO', selectedSideBetRiskMode);
    const yesRewardText = `+$${yesSnap.winYes * multiplier}`;
    const noRewardText = `+$${noSnap.winNo * multiplier}`;

    document.getElementById('sidebet-turn-banner').textContent = isMyTurn ? '🔥 ตาของคุณทาย YES/NO!' : '⏳ รอผู้เล่นอื่น...';
    document.getElementById('active-side-bet-box').innerHTML = `
      <div class="p-4 rounded-xl border border-sky-500/40 bg-slate-950 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div class="text-base font-black text-white">${sb.title}</div>
          <div class="text-xs text-slate-400">${sb.desc}</div>
          <div class="text-[11px] text-amber-300 mt-1">เลือกแล้ว: YES ${sb.yesPicks || 0} คน • NO ${sb.noPicks || 0} คน</div>
        </div>
        <div class="flex gap-2">
          <button id="btn-yn-yes" ${isMyTurn ? '' : 'disabled'} class="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs cursor-pointer">✅ YES (${yesRewardText})</button>
          <button id="btn-yn-no" ${isMyTurn ? '' : 'disabled'} class="px-4 py-2 rounded-xl bg-rose-500 text-white font-black text-xs cursor-pointer">❌ NO (${noRewardText})</button>
        </div>
      </div>`;

    ['YES', 'NO'].forEach(yn => {
      document.getElementById(`btn-yn-${yn.toLowerCase()}`)?.addEventListener('click', async () => {
        const rewardSnapshot = getSideBetRewards(sb, yn, selectedSideBetRiskMode);
        const updatedSideBet = {
          ...sb,
          yesPicks: (sb.yesPicks || 0) + (yn === 'YES' ? 1 : 0),
          noPicks: (sb.noPicks || 0) + (yn === 'NO' ? 1 : 0)
        };
        const players = state.players.map(p => p.id === myId ? { ...p, sideBet: { sideBetId: sb.id, chosenYN: yn, mode: selectedSideBetRiskMode, rewardSnapshot } } : p);
        const nextIdx = state.turnIndex + 1;
        const next = { ...state, activeSideBet: updatedSideBet, players, turnIndex: nextIdx };
        if (nextIdx >= state.reverseTurnOrder.length) {
          buildRaceDeckFromRevealedAndSecret(next, next.raceLogs);
          next.phase = 'RACING';
        }
        await commitState(next);
      });
    });
  }

  if (state.phase === 'RACING') {
    document.getElementById('race-log-feed').innerHTML = [...state.raceLogs].reverse().map((l, i) => `
      <div class="${i === 0 ? 'text-amber-300 font-semibold' : 'text-slate-400'} border-b border-slate-800/60 pb-1">${l}</div>
    `).join('');
  }

  if (state.phase === 'RACE_RESULTS' || state.phase === 'GAME_OVER') {
    const isGameOver = state.phase === 'GAME_OVER';
    document.getElementById('result-emoji').textContent = isGameOver ? '👑' : '🏁';
    document.getElementById('result-title').textContent = isGameOver ? '🏆 จบการแข่งขันทั้ง 3 รอบ!' : `สรุปรอบที่ ${state.raceNumber} / 3`;
    if (isGameOver) {
      const champion = [...state.players].sort((a, b) => b.money - a.money)[0];
      document.getElementById('result-subtitle').textContent = `ผู้ชนะเลิศคือ ${champion.name} ด้วยเหรียญรวม $${champion.money}! ตรวจสอบตารางอันดับรวมด้านล่าง`;
    } else {
      document.getElementById('result-subtitle').textContent = 'กำลังแสดงป๊อปอัปสรุปผลและไปรอบถัดไปอัตโนมัติ';
    }
    document.getElementById('podium-list').innerHTML = (state.podium || []).map((mid, idx) => {
      const m = MASCOTS.find(x => x.id === mid);
      const r = state.runners[mid];
      return `<div class="p-3 rounded-xl border border-slate-800 bg-slate-950 text-center">
        <div class="text-xl font-black mb-1">${m.bodyIcon}</div>
        <div class="text-xs font-bold ${m.labelColor}">${m.name}</div>
        <div class="text-xs font-black mt-1 text-amber-300">${r?.dq ? '❌ DQ' : `🏅 ที่ ${idx + 1}`}</div>
      </div>`;
    }).join('');
    document.getElementById('payout-breakdown').innerHTML = (state.lastPayouts || []).map(p => `<div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex justify-between"><span><b>${p.playerName}</b> • ${p.details.join(' | ')}</span><span class="font-black text-amber-300">รวม $${p.newTotal}</span></div>`).join('');

    const nextRaceBtn = document.getElementById('btn-next-race');
    if (isGameOver) {
      nextRaceBtn.textContent = '🔄 เริ่มทัวร์นาเมนต์ใหม่ (3 รอบ)';
      nextRaceBtn.classList.toggle('hidden', !isRoomHost(state));
    } else {
      nextRaceBtn.textContent = `➡️ ไปต่อรอบที่ ${state.raceNumber + 1} ${state.raceNumber + 1 === 3 ? '(รอบสุดท้าย คูณ 2X!)' : ''}`;
      nextRaceBtn.classList.toggle('hidden', !isRoomHost(state));
    }
  }

  document.getElementById('players-scoreboard').innerHTML = [...state.players].sort((a, b) => b.money - a.money).map((p, i) => `
    <div class="p-3 rounded-xl border border-slate-800 bg-slate-950 flex justify-between items-center">
      <div><span class="text-xs text-slate-500">#${i + 1}</span> <strong class="text-sm text-white">${p.name}</strong></div>
      <span class="font-black text-amber-300">$${p.money}</span>
    </div>
  `).join('');
}

async function triggerDrawCard(actorName) {
  if (!localState || localState.phase !== 'RACING' || isAnimatingStep) return;
  isAnimatingStep = true;
  setRacingControlsDisabled(true);
  try {
    const prev = localState;
    const nextRaw = applyDrawCardStep(prev, actorName);
    const prepared = gameMode === 'local' ? stepBotTurnsInSnapshot(nextRaw).state : nextRaw;
    localState = prepared;

    if (gameMode === 'online' && roomCode) {
      await updateRoomState(roomCode, localState);
    }
    await playSteppedCardAnimation(prev, localState);
  } finally {
    isAnimatingStep = false;
    setRacingControlsDisabled(false);
  }
}

// Wire UI events
renderLobbyMascots();
syncModeButtons();

initAuth(
  user => {
    currentUser = user;
    const el = document.getElementById('firebase-status');
    el.textContent = '🟢 เชื่อมต่อ Firebase พร้อมเล่น';
    el.className = 'text-xs px-2.5 py-1 rounded-full bg-emerald-950/80 text-emerald-300 border border-emerald-700/60';
  },
  err => {
    console.error('Firebase auth error:', err);
    const code = err?.code ? ` (${err.code})` : '';
    const el = document.getElementById('firebase-status');
    el.textContent = `⚠️ Firebase${code} — เล่นโหมดบอทได้`;
    el.className = 'text-xs px-2.5 py-1 rounded-full bg-amber-950/80 text-amber-300 border border-amber-700/60';
  }
);

document.getElementById('btn-start-local').addEventListener('click', () => {
  stopAutoRace();
  hideResultPopup();
  gameMode = 'local';
  const botCount = parseInt(document.getElementById('select-bot-count').value, 10);
  const players = [{ id: 'human_1', name: getPlayerName(), isBot: false, money: 10, ticket: null, sideBet: null, hand: [], insertedCard: null }];
  for (let i = 0; i < botCount; i++) players.push({ id: `bot_${i + 1}`, name: BOT_NAMES[i], isBot: true, money: 10, ticket: null, sideBet: null, hand: [], insertedCard: null });
  localState = stepBotTurnsInSnapshot(setupNewRace({ roomCode: 'LOCAL', hostId: 'human_1', players }, 1)).state;
  showView('game');
  renderGame(localState);
});

document.getElementById('btn-create-room').addEventListener('click', async () => {
  if (!currentUser) return alert('รอเชื่อมต่อ Firebase สักครู่ครับ');
  stopAutoRace();
  hideResultPopup();
  gameMode = 'online';
  roomCode = Math.random().toString(36).substring(2, 7).toUpperCase();
  await createRoomDoc(roomCode, currentUser.uid, getPlayerName());
  unsubscribeRoom = subscribeRoom(roomCode, async state => {
    localState = state;
    if (state.phase === 'WAITING') { hideResultPopup(); showView('waiting'); renderWaitingRoom(state); }
    else {
      showView('game'); renderGame(state);
      if (state.hostId === currentUser.uid && !hostBotBusy) {
        const { state: next, changed } = stepBotTurnsInSnapshot(state);
        if (changed) { hostBotBusy = true; await updateRoomState(roomCode, next); hostBotBusy = false; }
      }
    }
  });
});

document.getElementById('btn-join-room').addEventListener('click', async () => {
  if (!currentUser) return alert('รอเชื่อมต่อ Firebase สักครู่ครับ');
  const code = document.getElementById('input-room-code').value.trim().toUpperCase();
  if (!code) return;
  const res = await joinRoomDoc(code, currentUser.uid, getPlayerName());
  if (!res.ok) return alert(res.error);
  gameMode = 'online';
  roomCode = code;
  unsubscribeRoom = subscribeRoom(roomCode, state => {
    localState = state;
    if (state.phase === 'WAITING') { hideResultPopup(); showView('waiting'); renderWaitingRoom(state); }
    else { showView('game'); renderGame(state); }
  });
});

document.getElementById('btn-add-online-bot').addEventListener('click', async () => {
  if (!localState || localState.players.length >= 8) return;
  const botIdx = localState.players.filter(p => p.isBot).length;
  const players = [...localState.players, { id: `bot_${Date.now()}`, name: BOT_NAMES[botIdx % BOT_NAMES.length], isBot: true, money: 10, ticket: null, sideBet: null, hand: [], insertedCard: null }];
  await updateRoomState(roomCode, { ...localState, players });
});

document.getElementById('btn-start-online').addEventListener('click', async () => {
  if (!localState || localState.players.length < 3) return alert('ต้องมีอย่างน้อย 3 คน (เพิ่มบอท AI ได้)');
  const next = stepBotTurnsInSnapshot(setupNewRace(localState, 1)).state;
  await updateRoomState(roomCode, next);
});

document.getElementById('btn-draw-card').addEventListener('click', async () => {
  stopAutoRace();
  const actor = localState?.players.find(p => p.id === getMyId())?.name || 'ผู้เล่น';
  await triggerDrawCard(actor);
});

document.getElementById('btn-auto-race').addEventListener('click', () => {
  if (autoRaceTimer) return stopAutoRace();
  document.getElementById('btn-auto-race').textContent = '⏸️ หยุดอัตโนมัติ';
  autoRaceTimer = setInterval(async () => {
    if (!localState || localState.phase !== 'RACING') return stopAutoRace();
    await triggerDrawCard('AUTO');
  }, 1150);
});

document.getElementById('btn-next-race').addEventListener('click', advanceToNextRound);
document.getElementById('btn-popup-next-race').addEventListener('click', () => {
  if (localState?.phase === 'GAME_OVER') {
    scrollToLeaderboard();
  } else {
    advanceToNextRound();
  }
});

document.getElementById('btn-tmode-safe').addEventListener('click', () => { selectedTicketMode = 'safe'; syncModeButtons(); if (localState) renderGame(localState); });
document.getElementById('btn-tmode-risk').addEventListener('click', () => { selectedTicketMode = 'risk'; syncModeButtons(); if (localState) renderGame(localState); });
document.getElementById('btn-sbmode-safe').addEventListener('click', () => { selectedSideBetRiskMode = 'safe'; syncModeButtons(); if (localState) renderGame(localState); });
document.getElementById('btn-sbmode-risk').addEventListener('click', () => { selectedSideBetRiskMode = 'risk'; syncModeButtons(); if (localState) renderGame(localState); });
document.getElementById('btn-copy-code').addEventListener('click', () => navigator.clipboard.writeText(roomCode));
document.getElementById('btn-leave-room').addEventListener('click', () => { stopAutoRace(); hideResultPopup(); unsubscribeRoom?.(); localState = null; showView('lobby'); });
document.getElementById('btn-open-rules').addEventListener('click', () => document.getElementById('modal-rules').classList.remove('hidden'));
document.getElementById('btn-close-rules').addEventListener('click', () => document.getElementById('modal-rules').classList.add('hidden'));
document.getElementById('btn-accept-rules').addEventListener('click', () => document.getElementById('modal-rules').classList.add('hidden'));
