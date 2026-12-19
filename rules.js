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
    const baseYes = Math.max(1, 4 - count);
    const baseNo = Math.max(1, 3 - count);
    return { winYes: baseYes, winNo: baseNo, lose: 0 };
  }
  const baseYes = Math.max(2, 7 - count);
  const baseNo = Math.max(2, 6 - count);
  return { winYes: baseYes, winNo: baseNo, lose: -3 };
}

// Inside setupNewRace, add pick counters to activeSideBet:
// activeSideBet: { ...shuffleArray(SIDE_BET_DEFINITIONS)[0], flippedToYes: false, yesPicks: 0, noPicks: 0 },

// Inside finalizeRace, replace the player payout loop with:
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
