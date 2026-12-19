if (state.phase === 'INSERT_HAND') {
    document.getElementById('prep-visible-count').textContent = state.visibleDeck.length;
    document.getElementById('visible-deck-list').innerHTML = state.visibleDeck.map(c => `
      <div class="p-2.5 rounded-xl border border-slate-800 bg-slate-950 flex flex-col justify-between">
        <div class="text-xs font-bold text-white leading-snug">${c.title}</div>
        <div class="text-[10px] text-slate-400 mt-1 leading-snug">${c.desc || ''}</div>
      </div>
    `).join('');
    // ...keep hand-pick-btn wiring as-is
  }

  if (state.phase === 'PICK_TICKET') {
    const isMyTurn = state.turnOrder[state.turnIndex] === myId;
    const multiplier = state.raceNumber === 3 ? 2 : 1;
    document.getElementById('ticket-turn-banner').textContent = isMyTurn ? '🔥 ตาของคุณเลือกตั๋ว!' : '⏳ รอผู้เล่นอื่น...';
    document.getElementById('ticket-mode-desc').textContent = selectedTicketMode === 'safe'
      ? 'Safe (จ่ายน้อยกว่า แต่ไม่ติดลบ)'
      : 'Risk (ได้เหรียญสูง แต่ที่ 3/4/DQ ติดลบ!)';

    document.getElementById('betting-tickets-grid').innerHTML = state.tickets.map(t => {
      const m = MASCOTS.find(x => x.id === t.mascotId);
      const safePays = t.safePayouts.map(v => `$${v * multiplier}`).join(' / ');
      const riskPays = t.riskPayouts.map(v => {
        const val = v * multiplier;
        return val < 0 ? `-$${Math.abs(val)}` : `$${val}`;
      }).join(' / ');

      return `
        <button data-ticket-id="${t.id}" ${!isMyTurn || t.claimedBy ? 'disabled' : ''}
          class="ticket-pick-btn p-3 rounded-xl border text-left space-y-2 ${t.claimedBy ? 'border-slate-800 opacity-50' : 'border-amber-500/60 bg-slate-950'}">
          <div class="flex items-center justify-between">
            <div class="text-sm font-bold ${m.labelColor}">${m.emoji} ${m.name} (ใบที่ ${t.copyNum})</div>
            <span class="text-[11px] text-slate-300">${t.claimedBy ? 'ถูกเลือกแล้ว' : selectedTicketMode.toUpperCase()}</span>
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
    // ...keep ticket-pick-btn wiring as-is
  }
