import { MASCOTS, SIDE_BET_DEFINITIONS, LANE_COUNT, STAR_SPACES, FINISH_LINE } from './config.js';

export function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getVisibleCardCountForPlayers(playerCount) {
  return 14 - Math.max(3, Math.min(8, playerCount));
}

export function generateFull53Deck() {
  const cards = [];
  let idx = 1;

  MASCOTS.forEach(m => {
    const dirLabel = m.swerveDir === 'right' ? 'ปัดขวา' : 'ปัดซ้าย';
    cards.push({ id: `c_${idx++}`, scope: 'mascot', type: 'recover_move', mascotId: m.id, steps: 2, title: `${m.emoji} ${m.name}: Recover Then 2`, desc: `ลุกขึ้น (ถ้าล้ม) แล้วเดิน 2 ช่อง`, isSecret: false });
    cards.push({ id: `c_${idx++}`, scope: 'mascot', type: 'recover_move', mascotId: m.id, steps: 1, title: `${m.emoji} ${m.name}: Recover Then 1`, desc: `ลุกขึ้น (ถ้าล้ม) แล้วเดิน 1 ช่อง`, isSecret: false });
    cards.push({ id: `c_${idx++}`, scope: 'mascot', type: 'move', mascotId: m.id, steps: 3, title: `${m.emoji} ${m.name}: +3`, desc: `เดินหน้า 3 ช่องตามทิศที่หันอยู่`, isSecret: false });
    cards.push({ id: `c_${idx++}`, scope: 'mascot', type: 'move', mascotId: m.id, steps: 2, title: `${m.emoji} ${m.name}: +2`, desc: `เดินหน้า 2 ช่องตามทิศที่หันอยู่`, isSecret: false });
    cards.push({ id: `c_${idx++}`, scope: 'mascot', type: 'move', mascotId: m.id, steps: -2, title: `${m.emoji} ${m.name}: -2`, desc: `ถอยหลัง 2 ช่อง`, isSecret: false });
    cards.push({ id: `c_${idx++}`, scope: 'mascot', type: 'star', mascotId: m.id, steps: 1, title: `${m.emoji} ${m.name}: Star`, desc: `พุ่งไปช่องดาว ⭐ ถัดไป`, isSecret: false });
    cards.push({ id: `c_${idx++}`, scope: 'mascot', type: 'fall_down', mascotId: m.id, steps: 0, title: `${m.emoji} ${m.name}: Fall Down`, desc: `${m.name} ล้มลง`, isSecret: false });
    cards.push({ id: `c_${idx++}`, scope: 'mascot', type: 'turn_around', mascotId: m.id, steps: 0, title: `${m.emoji} ${m.name}: Turn Around`, desc: `${m.name} หันหลังกลับทิศ`, isSecret: false });
    cards.push({ id: `c_${idx++}`, scope: 'mascot', type: 'move_swerve', mascotId: m.id, steps: 1, swerveDir: m.swerveDir, title: `${m.emoji} ${m.name}: 1 Then Swerve (${dirLabel})`, desc: `เดิน 1 แล้วปัด${dirLabel}`, isSecret: false });
    cards.push({ id: `c_${idx++}`, scope: 'mascot', type: 'move_swerve', mascotId: m.id, steps: 2, swerveDir: m.swerveDir, title: `${m.emoji} ${m.name}: 2 Then Swerve (${dirLabel})`, desc: `เดิน 2 แล้วปัด${dirLabel}`, isSecret: false });
    cards.push({ id: `c_${idx++}`, scope: 'mascot', type: 'move_swerve', mascotId: m.id, steps: 3, swerveDir: m.swerveDir, title: `${m.emoji} ${m.name}: 3 Then Swerve (${dirLabel})`, desc: `เดิน 3 แล้วปัด${dirLabel}`, isSecret: false });
  });

  cards.push({ id: `c_${idx++}`, scope: 'all', type: 'recover_move_all', mascotId: null, steps: 2, title: `🌐 ทุกตัว: Recover Then 2`, desc: `ทุกตัวลุกแล้วเดิน 2 ช่อง`, isSecret: false });
  cards.push({ id: `c_${idx++}`, scope: 'all', type: 'recover_move_all', mascotId: null, steps: 3, title: `🌐 ทุกตัว: Recover Then 3`, desc: `ทุกตัวลุกแล้วเดิน 3 ช่อง`, isSecret: false });
  [1, 1, 2, 2, 3, 3].forEach(stepVal => {
    cards.push({ id: `c_${idx++}`, scope: 'all', type: 'move_all', mascotId: null, steps: stepVal, title: `🌐 ทุกตัว: +${stepVal}`, desc: `ทุกตัวเดินหน้า ${stepVal} ช่อง`, isSecret: false });
  });
  cards.push({ id: `c_${idx++}`, scope: 'all', type: 'move_all', mascotId: null, steps: -2, title: `🌐 ทุกตัว: -2`, desc: `ทุกตัวถอยหลัง 2 ช่อง`, isSecret: false });
  return cards;
}

export function generateTicketsPool() {
  return MASCOTS.map(m => ({
    id: `t_${m.id}`,
    mascotId: m.id,
    pickCount: 0,
    safePayouts: [5, 3, 2],
    riskPayouts: [9, 5, -3],
    claimedByIds: []
  }));
}

export function applyTicketDecay(ticket) {
  const drop = ticket.pickCount || 0;
  ticket.safePayouts = [
    Math.max(1, 5 - drop),
    Math.max(1, 3 - drop),
    Math.max(0, 2 - drop)
  ];
  ticket.riskPayouts = [
    Math.max(2, 9 - drop),
    Math.max(1, 5 - drop),
    -3
  ];
}

export function getSideBetRewards(activeSideBet, chosenYN, mode) {
  const count = chosenYN === 'YES' ? (activeSideBet?.yesPicks || 0) : (activeSideBet?.noPicks || 0);
  if (mode === 'safe') {
    return {
      winYes: Math.max(1, 4 - count),
      winNo: Math.max(1, 3 - count),
      lose: 0
    };
  }
  return {
    winYes: Math.max(2, 7 - count),
    winNo: Math.max(2, 6 - count),
    lose: -3
  };
}

export function setupNewRace(state, raceNum) {
  const deckPool = shuffleArray(generateFull53Deck());
  const visibleCount = Math.min(deckPool.length, getVisibleCardCountForPlayers(state.players.length));
  const visibleDeck = deckPool.splice(0, visibleCount);

  const updatedPlayers = state.players.map((p, pIdx) => ({
    ...p,
    ticket: null,
    sideBet: null,
    insertedCard: null,
    hand: deckPool.splice(0, 3).map((c, cIdx) => ({
      ...c,
      id: `hand_${p.id}_${raceNum}_${pIdx}_${cIdx}_${Math.random().toString(36).slice(2, 6)}`,
      isSecret: true
    }))
  }));

  const offset = (raceNum - 1) % state.players.length;
  const forwardOrder = [...state.players.slice(offset), ...state.players.slice(0, offset)].map(p => p.id);

  const runners = {};
  MASCOTS.forEach(m => {
    runners[m.id] = { id: m.id, pos: m.startPos, laneIndex: m.startLane, facing: 1, fallen: false, dq: false, finishedOrder: null };
  });

  return {
    ...state,
    raceNumber: raceNum,
    phase: 'INSERT_HAND',
    endReason: null,
    finishLine: FINISH_LINE,
    runners,
    visibleDeck,
    burnedCount: 3,
    deckCycles: 0,
    raceDeck: [],
    discardPile: [],
    tickets: generateTicketsPool(),
    activeSideBet: { ...shuffleArray(SIDE_BET_DEFINITIONS)[0], flippedToYes: false, yesPicks: 0, noPicks: 0 },
    turnOrder: forwardOrder,
    reverseTurnOrder: [...forwardOrder].reverse(),
    turnIndex: 0,
    players: updatedPlayers,
    lastDrawnCard: null,
    dqOrder: [],
    simultaneousDqIds: [],
    liveEvents: { anyDq: false, outOfBounds: false, knockedOut: false, finalStretchMoved: false },
    raceLogs: [`🏁 รอบที่ ${raceNum}/3 เริ่มแล้ว! ขั้นที่ 1: เลือกการ์ดลับ`],
    podium: [],
    lastPayouts: []
  };
}

export function buildRaceDeckFromRevealedAndSecret(state, logs) {
  const secretCards = state.players.filter(p => p.insertedCard).map(p => ({ ...p.insertedCard, insertedByName: p.name }));
  const combined = shuffleArray([...state.visibleDeck, ...secretCards]);
  const burnTotal = Math.min(3, combined.length);
  state.burnedCount = burnTotal;
  state.deckCycles = 0;
  state.discardPile = combined.splice(0, burnTotal);
  state.raceDeck = combined;
  logs.push(`🔥 สับการ์ดเปิด + การ์ดลับ เผาทิ้ง ${burnTotal} ใบ (เหลือ ${combined.length} ใบ)`);
}

export function computeLiveStandings(state) {
  const dqOrder = state.dqOrder || [];
  const all = Object.values(state.runners);
  const finished = all.filter(r => !r.dq && r.finishedOrder !== null).sort((a, b) => a.finishedOrder - b.finishedOrder).map(r => r.id);
  const active = all.filter(r => !r.dq && r.finishedOrder === null).sort((a, b) => b.pos - a.pos).map(r => r.id);
  const ordered = [...finished, ...active, ...[...dqOrder].reverse()];
  MASCOTS.forEach(m => { if (!ordered.includes(m.id)) ordered.push(m.id); });
  return ordered;
}

function standUpAllFallen(state, logs, reason) {
  MASCOTS.forEach(m => {
    const r = state.runners[m.id];
    if (r && !r.dq && r.finishedOrder === null && r.fallen) {
      r.fallen = false;
      logs.push(`🧍‍♂️ ${m.emoji} ${m.name} ลุกขึ้นยืนอัตโนมัติ (${reason})`);
    }
  });
}

function markDq(state, mascotId, logs, batchId = null) {
  const r = state.runners[mascotId];
  const m = MASCOTS.find(x => x.id === mascotId);
  if (!r || r.dq) return;

  r.dq = true;
  r.fallen = false;
  r.dqBatchId = batchId;

  state.dqOrder = [...(state.dqOrder || []), mascotId];
  state.liveEvents.anyDq = true;
  state.liveEvents.outOfBounds = true;
  logs.push(`❌ ${m.emoji} ${m.name} ตกขอบสนาม (DQ)`);
}

function applyFallDown(state, mascotId, logs, reason) {
  const r = state.runners[mascotId];
  const m = MASCOTS.find(x => x.id === mascotId);
  if (!r || r.dq || r.finishedOrder !== null) return;
  if (r.fallen) {
    state.liveEvents.knockedOut = true;
    logs.push(`🥊 ${m.emoji} ${m.name} ล้มซ้ำ (${reason})`);
  } else {
    r.fallen = true;
    logs.push(`💥 ${m.emoji} ${m.name} ล้มลง (${reason})`);
  }
}

function checkSameTileFallDown(state, mover, logs) {
  if (mover.dq || mover.finishedOrder !== null || mover.pos <= 0 || mover.pos >= FINISH_LINE) return;
  const m = MASCOTS.find(x => x.id === mover.id);
  Object.values(state.runners)
    .filter(
      o =>
        o.id !== mover.id &&
        !o.dq &&
        o.finishedOrder === null &&
        o.laneIndex === mover.laneIndex &&
        o.pos === mover.pos
    )
    .forEach(o => applyFallDown(state, o.id, logs, `ถูก ${m.name} ชนในเลน ${mover.laneIndex + 1} ช่อง ${mover.pos}`));
}

function checkFinish(state, r, logs) {
  if (r.dq || r.finishedOrder !== null || r.pos < FINISH_LINE) return;
  const m = MASCOTS.find(x => x.id === r.id);
  r.finishedOrder = Object.values(state.runners).filter(x => !x.dq && x.finishedOrder !== null).length + 1;
  r.fallen = false;
  logs.push(`🏁 ${m.emoji} ${m.name} เข้าเส้นชัยอันดับ ${r.finishedOrder}!`);
}

function moveSingleMascot(state, mascotId, steps, logs) {
  const r = state.runners[mascotId];
  const m = MASCOTS.find(x => x.id === mascotId);
  if (!r || r.dq || r.finishedOrder !== null) return;
  if (r.fallen) return logs.push(`⚠️ ${m.emoji} ${m.name} ล้มอยู่ ขยับไม่ได้`);

  const delta = steps * r.facing;
  const prevPos = r.pos;

  if (delta > 0) {
    for (let step = 1; step <= delta; step++) {
      const p = prevPos + step;
      if (p >= FINISH_LINE) { r.pos = p; break; }
      if (step < delta) {
        Object.values(state.runners)
          .filter(
            o =>
              o.id !== r.id &&
              !o.dq &&
              o.finishedOrder === null &&
              o.laneIndex === r.laneIndex &&
              o.pos === p
          )
          .forEach(o => applyFallDown(state, o.id, logs, `ถูก ${m.name} วิ่งผ่านในเลน ${r.laneIndex + 1} ช่อง ${p}`));
      }
      r.pos = p;
    }
  } else {
    r.pos += delta;
  }

  if (prevPos === 8 || prevPos === 9 || r.pos === 8 || r.pos === 9) state.liveEvents.finalStretchMoved = true;
  logs.push(`🐾 ${m.emoji} ${m.name} ช่อง ${prevPos} → ${r.pos} (เลน ${r.laneIndex + 1})`);

  if (r.pos < 0) return markDq(state, mascotId, logs);
  if (r.pos < FINISH_LINE) checkSameTileFallDown(state, r, logs);
  checkFinish(state, r, logs);
}

function applyAllMascotsMove(state, steps, logs) {
  const activeIds = MASCOTS
    .map(m => m.id)
    .filter(id => {
      const r = state.runners[id];
      return r && !r.dq && r.finishedOrder === null;
    });

  const wouldDqIds = activeIds.filter(id => {
    const r = state.runners[id];
    if (r.fallen) return false;
    return r.pos + steps * r.facing < 0;
  });

  const simultaneousBatchId = wouldDqIds.length > 1 ? `dq_batch_${Date.now()}_${Math.random().toString(36).slice(2, 6)}` : null;
  if (simultaneousBatchId) {
    state.simultaneousDqIds = [...new Set([...(state.simultaneousDqIds || []), ...wouldDqIds])];
    logs.push(`⚠️ ออกนอกสนามพร้อมกัน ${wouldDqIds.length} ตัว → ได้อันดับ 4 ร่วม และตั๋วมาสคอตได้ 0 เหรียญรอบนี้`);
  }

  activeIds.forEach(id => {
    const r = state.runners[id];
    if (!r || r.dq || r.finishedOrder !== null) return;
    if (r.fallen) {
      const m = MASCOTS.find(x => x.id === id);
      logs.push(`⚠️ ${m.emoji} ${m.name} ล้มอยู่ ขยับไม่ได้`);
      return;
    }
    const nextPos = r.pos + steps * r.facing;
    if (nextPos < 0) {
      markDq(state, id, logs, simultaneousBatchId);
      return;
    }
    moveSingleMascot(state, id, steps, logs);
  });
}

function applySwerveLaneRule(state, swerver, swerveDir, logs) {
  const m = MASCOTS.find(x => x.id === swerver.id);
  const targetLane = swerver.laneIndex + (swerveDir === 'right' ? 1 : -1);
  swerver.facing = swerveDir === 'right' ? 1 : -1;
  if (targetLane < 0 || targetLane >= LANE_COUNT) return;

  const occupant = Object.values(state.runners).find(
    o => o.id !== swerver.id && !o.dq && o.finishedOrder === null && o.laneIndex === targetLane && o.pos === swerver.pos
  );

  if (occupant) {
    const om = MASCOTS.find(x => x.id === occupant.id);
    applyFallDown(state, occupant.id, logs, `ถูก ${m.name} ปัดเลนชน`);
    logs.push(`🛡️ ${m.name} ปัดชน ${om.name} ในเลน ${targetLane + 1} → อยู่เลน ${swerver.laneIndex + 1} เดิม`);
  } else {
    const oldLane = swerver.laneIndex + 1;
    swerver.laneIndex = targetLane;
    logs.push(`🔀 ${m.name} เปลี่ยนเลน ${oldLane} → ${targetLane + 1}`);
  }
}

export function applyDrawCardStep(rawState, actorName) {
  const state = JSON.parse(JSON.stringify(rawState));
  const logs = [...state.raceLogs];
  state.deckCycles = state.deckCycles || 0;
  state.simultaneousDqIds = state.simultaneousDqIds || [];

  if (state.raceDeck.length === 0) {
    if (state.discardPile.length > 0) {
      state.raceDeck = shuffleArray(state.discardPile);
      state.discardPile = [];
      state.deckCycles += 1;
      logs.push(`♻️ วนกองครบ ${state.deckCycles} รอบ`);
      if (state.deckCycles >= 2) standUpAllFallen(state, logs, `วนกองครบ ${state.deckCycles} รอบ`);
    } else {
      standUpAllFallen(state, logs, 'การ์ดหมดกอง');
      state.endReason = 'DECK_EXHAUSTED';
      return finalizeRace(state, logs);
    }
  }

  const card = state.raceDeck.shift();
  state.discardPile.push(card);
  state.lastDrawnCard = card;
  logs.push(`🃏 ${actorName} เปิด: ${card.title}`);

  if (card.type === 'recover_move') {
    const r = state.runners[card.mascotId];
    if (r && !r.dq && r.finishedOrder === null) { r.fallen = false; moveSingleMascot(state, card.mascotId, card.steps, logs); }
  } else if (card.type === 'move') {
    moveSingleMascot(state, card.mascotId, card.steps, logs);
  } else if (card.type === 'star') {
    const r = state.runners[card.mascotId];
    if (r && !r.dq && r.finishedOrder === null && !r.fallen) {
      const nextStar = STAR_SPACES.find(s => s > r.pos);
      if (nextStar !== undefined) { r.pos = nextStar; checkSameTileFallDown(state, r, logs); checkFinish(state, r, logs); }
      else moveSingleMascot(state, card.mascotId, 1, logs);
    }
  } else if (card.type === 'fall_down') {
    applyFallDown(state, card.mascotId, logs, 'การ์ดสั่งล้ม');
  } else if (card.type === 'turn_around') {
    const r = state.runners[card.mascotId];
    if (r && !r.dq && r.finishedOrder === null) r.facing *= -1;
  } else if (card.type === 'move_swerve') {
    const r = state.runners[card.mascotId];
    if (r && !r.dq && r.finishedOrder === null && !r.fallen) {
      moveSingleMascot(state, card.mascotId, card.steps, logs);
      if (!r.dq && r.finishedOrder === null && !r.fallen) applySwerveLaneRule(state, r, card.swerveDir, logs);
    }
  } else if (card.type === 'recover_move_all') {
    MASCOTS.forEach(m => {
      const r = state.runners[m.id];
      if (r && !r.dq && r.finishedOrder === null) r.fallen = false;
    });
    applyAllMascotsMove(state, card.steps, logs);
  } else if (card.type === 'move_all') {
    applyAllMascotsMove(state, card.steps, logs);
  }

  const active = Object.values(state.runners).filter(r => !r.dq && r.finishedOrder === null);
  const posCounts = {};
  let twoSameSpace = false;
  active.forEach(r => {
    if (r.pos > 0 && r.pos < FINISH_LINE) {
      const key = `${r.laneIndex}:${r.pos}`;
      posCounts[key] = (posCounts[key] || 0) + 1;
      if (posCounts[key] >= 2) twoSameSpace = true;
    }
  });
  const condMap = {
    sb_two_fallen: active.filter(r => r.fallen).length >= 2,
    sb_two_before_finish: active.filter(r => r.pos === 9).length >= 2,
    sb_any_dq: state.liveEvents.anyDq,
    sb_final_stretch_move: state.liveEvents.finalStretchMoved,
    sb_out_of_bounds: state.liveEvents.outOfBounds,
    sb_two_same_space: twoSameSpace,
    sb_knocked_out: state.liveEvents.knockedOut
  };
  if (state.activeSideBet && !state.activeSideBet.flippedToYes && condMap[state.activeSideBet.id]) {
    state.activeSideBet.flippedToYes = true;
    logs.push(`⚡ พลิกเป็น YES: "${state.activeSideBet.title}"`);
  }

  state.raceLogs = logs;

  if (active.length === 0) {
    state.endReason = 'ALL_DQ';
    logs.push('🛑 มาสคอตออกนอกสนามพร้อมกันหมด! จบรอบทันที');
    return finalizeRace(state, logs);
  }
  if (active.length === 1) {
    state.endReason = 'LAST_STANDING';
    logs.push('🛑 เหลือมาสคอตในสนามเพียง 1 ตัว! จบรอบทันที');
    return finalizeRace(state, logs);
  }
  if (active.every(r => r.fallen) && state.deckCycles >= 3) {
    state.endReason = 'ALL_FALLEN';
    return finalizeRace(state, logs);
  }
  return state;
}

export function finalizeRace(state, logs) {
  const orderedIds = computeLiveStandings(state);
  const simultaneousIds = new Set(state.simultaneousDqIds || []);
  state.podium = orderedIds;

  orderedIds.forEach((id, idx) => {
    if (state.runners[id]) {
      const isMultiDq = state.runners[id].dq && simultaneousIds.has(id);
      state.runners[id].finishedOrder = isMultiDq ? 4 : idx + 1;
    }
  });

  const actualOutcome = state.activeSideBet?.flippedToYes ? 'YES' : 'NO';
  const multiplier = state.raceNumber === 3 ? 2 : 1;

  state.lastPayouts = state.players.map(p => {
    let earned = 0;
    const details = [];
    if (p.ticket) {
      const isMultiDqMascot = simultaneousIds.has(p.ticket.mascotId);
      if (isMultiDqMascot) {
        details.push('ตั๋ว ที่ 4 (ออกพร้อมกัน): $0');
      } else {
        const rankIdx = orderedIds.indexOf(p.ticket.mascotId);
        const snap = p.ticket.payoutSnapshot;
        let base = 0;
        if (snap) {
          base = p.ticket.mode === 'safe'
            ? (snap.safePayouts[rankIdx] ?? 0)
            : (snap.riskPayouts[Math.min(rankIdx, 2)] ?? -3);
        } else {
          const tObj = state.tickets.find(t => t.id === p.ticket.ticketId);
          base = p.ticket.mode === 'safe'
            ? (tObj?.safePayouts[rankIdx] ?? 0)
            : (tObj?.riskPayouts[Math.min(rankIdx, 2)] ?? -3);
        }
        const pay = base * multiplier;
        earned += pay;
        details.push(`ตั๋ว ที่ ${rankIdx + 1}: ${pay >= 0 ? `+$${pay}` : `-$${Math.abs(pay)}`}`);
      }
    }
    if (p.sideBet) {
      const won = p.sideBet.chosenYN === actualOutcome;
      const snap = p.sideBet.rewardSnapshot;
      let base = 0;
      if (snap) {
        base = won ? (actualOutcome === 'YES' ? snap.winYes : snap.winNo) : snap.lose;
      } else {
        base = p.sideBet.mode === 'safe'
          ? (won ? (actualOutcome === 'YES' ? 4 : 3) : 0)
          : (won ? (actualOutcome === 'YES' ? 7 : 6) : -3);
      }
      const pay = base * multiplier;
      earned += pay;
      details.push(`YES/NO: ${pay >= 0 ? `+$${pay}` : `-$${Math.abs(pay)}`}`);
    }
    p.money += earned;
    return { playerId: p.id, playerName: p.name, earned, newTotal: p.money, details };
  });

  state.phase = state.raceNumber >= 3 ? 'GAME_OVER' : 'RACE_RESULTS';
  logs.push(`🏆 จบรอบที่ ${state.raceNumber}! ผล YES/NO: ${actualOutcome}`);
  state.raceLogs = logs;
  return state;
}
