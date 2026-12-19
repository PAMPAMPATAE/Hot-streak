import { buildRaceDeckFromRevealedAndSecret, applyTicketDecay, getSideBetRewards } from './rules.js';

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
      if (!state.tickets.length) break;

      const chosen = [...state.tickets].sort((a, b) => (a.pickCount || 0) - (b.pickCount || 0))[0];
      const mode = Math.random() > 0.65 ? 'risk' : 'safe';
      const payoutSnapshot = {
        safePayouts: [...chosen.safePayouts],
        riskPayouts: [...chosen.riskPayouts]
      };

      chosen.claimedByIds = [...(chosen.claimedByIds || []), drafter.id];
      chosen.pickCount = (chosen.pickCount || 0) + 1;
      applyTicketDecay(chosen);

      drafter.ticket = { ticketId: chosen.id, mascotId: chosen.mascotId, mode, payoutSnapshot };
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

      const sb = state.activeSideBet;
      const chosenYN = (sb.yesPicks || 0) <= (sb.noPicks || 0) ? 'YES' : 'NO';
      const mode = Math.random() > 0.7 ? 'risk' : 'safe';
      const rewardSnapshot = getSideBetRewards(sb, chosenYN, mode);

      if (chosenYN === 'YES') sb.yesPicks = (sb.yesPicks || 0) + 1;
      else sb.noPicks = (sb.noPicks || 0) + 1;

      drafter.sideBet = { sideBetId: sb.id, chosenYN, mode, rewardSnapshot };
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
