import { buildRaceDeckFromRevealedAndSecret } from './rules.js';

export function stepBotTurnsInSnapshot(rawState) {
  const state = JSON.parse(JSON.stringify(rawState));
  let changed = false;

  if (state.phase === 'INSERT_HAND') {
    state.players.forEach(p => {
      if (p.isBot && !p.insertedCard && p.hand?.length) {
        p.insertedCard = p.hand[Math.floor(Math.random() * p.hand.length)];
        changed = true;
      }
    });
    if (state.players.every(p => p.insertedCard !== null)) {
      state.phase = 'PICK_TICKET';
      state.turnIndex = 0;
      state.raceLogs.push('✅ ทุกคนเลือกการ์ดลับครบแล้ว! ขั้นที่ 2: เลือกตั๋วมาสคอต');
      changed = true;
    }
  }

  if (state.phase === 'PICK_TICKET') {
    while (state.turnIndex < state.turnOrder.length) {
      const drafter = state.players.find(p => p.id === state.turnOrder[state.turnIndex]);
      if (!drafter?.isBot || drafter.ticket) break;
      const available = state.tickets.filter(t => !t.claimedBy).sort((a, b) => a.copyNum - b.copyNum);
      if (!available.length) break;
      const chosen = available[0];
      const mode = Math.random() > 0.65 ? 'risk' : 'safe';
      chosen.claimedBy = drafter.id;
      chosen.chosenSide = mode;
      drafter.ticket = { ticketId: chosen.id, mascotId: chosen.mascotId, mode };
      state.turnIndex += 1;
      changed = true;
    }
    if (state.turnIndex >= state.turnOrder.length) {
      state.phase = 'PICK_SIDEBET';
      state.turnIndex = 0;
      state.raceLogs.push('🎟️ เลือกตั๋วครบแล้ว! ขั้นที่ 3: ทาย YES/NO');
      changed = true;
    }
  }

  if (state.phase === 'PICK_SIDEBET') {
    while (state.turnIndex < state.reverseTurnOrder.length) {
      const drafter = state.players.find(p => p.id === state.reverseTurnOrder[state.turnIndex]);
      if (!drafter?.isBot || drafter.sideBet) break;
      drafter.sideBet = {
        sideBetId: state.activeSideBet.id,
        chosenYN: Math.random() > 0.5 ? 'YES' : 'NO',
        mode: Math.random() > 0.7 ? 'risk' : 'safe'
      };
      state.turnIndex += 1;
      changed = true;
    }
    if (state.turnIndex >= state.reverseTurnOrder.length) {
      buildRaceDeckFromRevealedAndSecret(state, state.raceLogs);
      state.phase = 'RACING';
      state.raceLogs.push('🏁 ขั้นที่ 4: เริ่มแข่ง!');
      changed = true;
    }
  }

  return { state, changed };
}