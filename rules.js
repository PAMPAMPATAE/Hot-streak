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

function applyAllMascotsMove(state, steps, logs) {
  const activeIds = MASCOTS
    .map(m => m.id)
    .filter(id => {
      const r = state.runners[id];
      return r && !r.dq && r.finishedOrder === null;
    });

  // Preview which active mascots would go out of bounds (< 0) on the same card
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

  // Live YES checks
  const active = Object.values(state.runners).filter(r => !r.dq && r.finishedOrder === null);
  const posCounts = {};
  let twoSameSpace = false;
  active.forEach(r => {
    if (r.pos > 0 && r.pos < FINISH_LINE) {
      posCounts[r.pos] = (posCounts[r.pos] || 0) + 1;
      if (posCounts[r.pos] >= 2) twoSameSpace = true;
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

  // End immediately if 0 mascots remain (all DQ'd), 1 remains, or all remaining are fallen after 3 cycles
  if (active.length === 0) {
    logs.push('🛑 มาสคอตออกนอกสนามพร้อมกันหมด! จบรอบทันที');
    return finalizeRace(state, logs);
  }
  if (active.length <= 1 || (active.every(r => r.fallen) && state.deckCycles >= 3)) {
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
        const tObj = state.tickets.find(t => t.id === p.ticket.ticketId);
        const base = p.ticket.mode === 'safe'
          ? (tObj?.safePayouts[rankIdx] ?? 0)
          : (tObj?.riskPayouts[Math.min(rankIdx, 2)] ?? -2);
        const pay = base * multiplier;
        earned += pay;
        details.push(`ตั๋ว ที่ ${rankIdx + 1}: ${pay >= 0 ? `+$${pay}` : `-$${Math.abs(pay)}`}`);
      }
    }
    if (p.sideBet) {
      const won = p.sideBet.chosenYN === actualOutcome;
      const base = p.sideBet.mode === 'safe'
        ? (won ? (actualOutcome === 'YES' ? 4 : 3) : 0)
        : (won ? (actualOutcome === 'YES' ? 7 : 6) : -3);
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
