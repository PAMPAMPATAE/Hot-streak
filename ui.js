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

// Inside renderGame(state):
  syncModeButtons();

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

  if (state.phase === 'RACE_RESULTS' || state.phase === 'GAME_OVER') {
    const isGameOver = state.phase === 'GAME_OVER';
    document.getElementById('result-emoji').textContent = isGameOver ? '👑' : '🏁';
    document.getElementById('result-title').textContent = isGameOver ? '🏆 จบการแข่งขันทั้ง 3 รอบ!' : `สรุปรอบที่ ${state.raceNumber} / 3`;
    if (isGameOver) {
      const champion = [...state.players].sort((a, b) => b.money - a.money)[0];
      document.getElementById('result-subtitle').textContent = `ผู้ชนะเลิศคือ ${champion.name} ด้วยเหรียญรวม $${champion.money}!`;
    } else {
      document.getElementById('result-subtitle').textContent = 'กดปุ่มด้านล่างเพื่อไปต่อรอบถัดไป';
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
    document.getElementById('btn-next-race').textContent = isGameOver
      ? '🔄 เริ่มทัวร์นาเมนต์ใหม่ (3 รอบ)'
      : `➡️ ไปต่อรอบที่ ${state.raceNumber + 1} ${state.raceNumber + 1 === 3 ? '(รอบสุดท้าย คูณ 2X!)' : ''}`;
  }

// Wire toggle buttons:
document.getElementById('btn-tmode-safe').addEventListener('click', () => { selectedTicketMode = 'safe'; syncModeButtons(); if (localState) renderGame(localState); });
document.getElementById('btn-tmode-risk').addEventListener('click', () => { selectedTicketMode = 'risk'; syncModeButtons(); if (localState) renderGame(localState); });
document.getElementById('btn-sbmode-safe').addEventListener('click', () => { selectedSideBetRiskMode = 'safe'; syncModeButtons(); if (localState) renderGame(localState); });
document.getElementById('btn-sbmode-risk').addEventListener('click', () => { selectedSideBetRiskMode = 'risk'; syncModeButtons(); if (localState) renderGame(localState); });
