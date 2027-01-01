(() => {
  'use strict';

  const W = 'w';
  const B = 'b';

  // Board geometry (SVG viewBox 900 x 640)
  const TILE_W = 525;     // tile width (full width, ~20% wider)
  const TILE_L = 12;      // left tile x
  const TILE_R = 542;     // right tile x (5px gap = the bar line)
  const X0 = 24;          // left edge of the points grid
  const HALF = 501;       // width of each points grid
  const COLW = HALF / 6;  // point width
  const BAR_R = 552;      // left edge of the right points grid
  const BAR_X = 539.5;    // center of the bar line
  const TOP = 48;
  const BOT = 720;
  const DIE1 = { x: 645, y: 384 };
  const DIE2 = { x: 697, y: 384 };
  // Off trays sit under the board
  const TRAY_Y = 773;
  const TRAY_H = 118;
  const TRAY_CY = TRAY_Y + TRAY_H / 2;

  const svg = document.getElementById('board');
  const SHOW = { 1: [0, 0], 2: [90, 0], 3: [0, -90], 4: [0, 90], 5: [-90, 0], 6: [0, 180] };
  const PIPCELLS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 1, 2, 6, 7, 8] };

  function buildDie() {
    return [1, 2, 3, 4, 5, 6].map(v => {
      const cells = Array.from({ length: 9 }, (_, i) =>
        `<span class="cell">${PIPCELLS[v].includes(i) ? '<span class="dot"></span>' : ''}</span>`
      ).join('');
      return `<div class="face face-${v}">${cells}</div>`;
    }).join('');
  }

  function showTransform(v) {
    const [bx, by] = SHOW[v];
    return `translate(-50%, -50%) rotateX(${bx}deg) rotateY(${by}deg)`;
  }
  const statusEl = document.getElementById('status');
  const playerEl = document.getElementById('player');
  let playerName = 'در انتظار...';
  const rollBtn = document.getElementById('roll');
  const undoBtn = document.getElementById('undo');
  const undoWrap = document.getElementById('undoWrap');
  const undoBarFill = document.getElementById('undoBarFill');
  const rollWrap = document.getElementById('rollWrap');
  const rollBarFill = document.getElementById('rollBarFill');
  const restartBtn = document.getElementById('restart');
  const againBtn = document.getElementById('again');
  const winnerEl = document.getElementById('winner');
  const winnerText = document.getElementById('winnerText');

  function startUndoCountdown(ms) {
    if (!undoWrap || !undoBarFill) return;
    if (undoBtn && undoBtn.disabled) return;
    stopUndoCountdown();
    const dur = ms || 1500;
    undoWrap.classList.add('counting');
    undoBarFill.style.transform = 'scaleX(1)';
    const start = performance.now();
    function tick(now) {
      const progress = Math.min((now - start) / dur, 1);
      undoBarFill.style.transform = 'scaleX(' + (1 - progress) + ')';
      if (progress < 1) {
        undoWrap._raf = requestAnimationFrame(tick);
      } else {
        undoWrap._raf = null;
        undoWrap.classList.remove('counting');
        undoBarFill.style.transform = 'scaleX(0)';
      }
    }
    undoWrap._raf = requestAnimationFrame(tick);
  }
  function stopUndoCountdown() {
    if (!undoWrap) return;
    if (undoWrap._raf) { cancelAnimationFrame(undoWrap._raf); undoWrap._raf = null; }
    undoWrap.classList.remove('counting');
    if (undoBarFill) undoBarFill.style.transform = 'scaleX(1)';
  }
  function startRollCountdown(ms) {
    if (!rollWrap || !rollBarFill) return;
    stopRollCountdown();
    const dur = ms || 8000;
    rollWrap.classList.add('counting');
    if (rollBarFill) rollBarFill.style.background = '#5b8def';
    rollBarFill.style.transform = 'scaleX(1)';
    const start = performance.now();
    function tick(now) {
      const progress = Math.min((now - start) / dur, 1);
      rollBarFill.style.transform = 'scaleX(' + (1 - progress) + ')';
      if (progress < 1) {
        rollWrap._raf = requestAnimationFrame(tick);
      } else {
        rollWrap._raf = null;
        rollWrap.classList.remove('counting');
        rollBarFill.style.transform = 'scaleX(0)';
      }
    }
    rollWrap._raf = requestAnimationFrame(tick);
  }
  function stopRollCountdown() {
    if (!rollWrap) return;
    if (rollWrap._raf) { cancelAnimationFrame(rollWrap._raf); rollWrap._raf = null; }
    rollWrap.classList.remove('counting');
    if (rollBarFill) rollBarFill.style.transform = 'scaleX(1)';
  }
  function startMoveCountdown(ms) {
    if (!rollWrap || !rollBarFill) return;
    stopMoveCountdown();
    const dur = ms || 10000;
    if (rollBarFill) rollBarFill.style.background = '#4caf50';
    rollWrap.classList.add('counting');
    rollBarFill.style.transform = 'scaleX(1)';
    const start = performance.now();
    function tick(now) {
      const progress = Math.min((now - start) / dur, 1);
      rollBarFill.style.transform = 'scaleX(' + (1 - progress) + ')';
      if (progress < 1) {
        rollWrap._raf = requestAnimationFrame(tick);
      } else {
        rollWrap._raf = null;
        rollWrap.classList.remove('counting');
        rollBarFill.style.transform = 'scaleX(0)';
      }
    }
    rollWrap._raf = requestAnimationFrame(tick);
  }
  function stopMoveCountdown() {
    if (!rollWrap) return;
    if (rollWrap._raf) { cancelAnimationFrame(rollWrap._raf); rollWrap._raf = null; }
    rollWrap.classList.remove('counting');
    if (rollBarFill) rollBarFill.style.transform = 'scaleX(1)';
  }

  const dieEls = [document.querySelector('#die0 .die3d'), document.querySelector('#die1 .die3d')];
  const dieRot = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
  dieEls.forEach(el => { if (el) el.innerHTML = buildDie(); });

  const tg = window.Telegram && window.Telegram.WebApp;
  if (tg) {
    try { tg.ready(); tg.expand(); } catch (e) { /* outside Telegram */ }
    try {
      const u = tg.initDataUnsafe && tg.initDataUnsafe.user;
      if (u) {
        const nm = [u.first_name, u.last_name].filter(Boolean).join(' ').trim() || u.username || 'مهمان';
        playerName = nm;
        if (playerEl) playerEl.textContent = nm;
      }
    } catch (e) { /* ignore */ }
  }

  let rolling = false;
  let endTurnTimer = null;
  let rollTimer = null;
  let moveTimer = null;
  let state = {};

  // ---------- geometry helpers ----------

  // Index i (0..23) is point number i + 1.
  // Standard board: points 1-12 in the bottom row (right to left),
  // points 13-24 in the top row (left to right).
  function visual(i) {
    if (i <= 11) return { row: 'bottom', col: 11 - i };
    return { row: 'top', col: i - 12 };
  }
  function colCenter(col) {
    const left = col < 6 ? X0 + col * COLW : BAR_R + (col - 6) * COLW;
    return left + COLW / 2;
  }
  function stackPos(i, k) {
    const v = visual(i);
    const n = state.points[i] ? state.points[i].count : (k + 1);
    let spacing = 58;
    if (n > 6) {
      // gap between white and black stacks = 10 (constant)
      const gap = 10;
      spacing = Math.max(5, Math.round((554 - gap) / (2 * (n - 1))));
    }
    const cy = v.row === 'top' ? 108 + spacing * k : 814 - spacing * k;
    return { cx: colCenter(v.col), cy };
  }
  // Bar checkers sit in the middle of the board, stacked out from the center.
  function barPos(color, k) {
    return { cx: BAR_X, cy: color === W ? 492 + k * 41 : 430 - k * 41 };
  }
  // Off trays: both above the board; black (player 2) on the left, white (player 1) on the right.
  // Single row of vertical bars (checkers on their side).
  function trayPos(color, k) {
    const baseX = color === B ? 43 : 625;
    return { cx: baseX + k * 30, cy: -34 };
  }

  // ---------- rules ----------

  function reset() {
    state.gen = (state.gen || 0) + 1;
    const pts = Array.from({ length: 24 }, () => ({ color: null, count: 0 }));
    const put = (i, c, n) => { pts[i] = { color: c, count: n }; };
    put(23, W, 2); put(12, W, 5); put(7, W, 3); put(5, W, 5);
    put(0, B, 2); put(11, B, 5); put(16, B, 3); put(18, B, 5);
    state.points = pts;
    state.bar = { w: 0, b: 0 };
    state.off = { w: 0, b: 0 };
    state.turn = W;
    state.phase = 'roll';
    state.rolled = null;
    state.rollingFaces = null;
    state.idleFaces = [randDie(), randDie()];
    state.dice = [];
    state.legal = [];
    state.selected = null;
    state.winner = null;
    state.anim = null;
    state.history = [];
    if (endTurnTimer) { clearTimeout(endTurnTimer); endTurnTimer = null; }
    if (rollTimer) { clearTimeout(rollTimer); rollTimer = null; }
    stopRollCountdown();
    if (moveTimer) { clearTimeout(moveTimer); moveTimer = null; }
    stopMoveCountdown();
    stopUndoCountdown();
    rolling = false;
    drag = null;
    render();
    if (state.phase === 'roll' && !state.winner && (!onlineMode || myColor === state.turn)) {
      rollTimer = setTimeout(() => {
        if (state.phase === 'roll' && !state.winner) startRoll();
      }, 8000);
      startRollCountdown(8000);
    }
  }

  function canLand(to, color) {
    const p = state.points[to];
    return !(p.color && p.color !== color && p.count >= 2);
  }

  function canBearOff(i, d, color) {
    if (state.bar[color] > 0) return false;
    const lo = color === W ? 0 : 18;
    const hi = color === W ? 5 : 23;
    for (let j = 0; j < 24; j++) {
      const p = state.points[j];
      if (p.color === color && p.count > 0 && (j < lo || j > hi)) return false;
    }
    if (color === W) {
      if (i - d >= 0) return false;
      if (d === i + 1) return true;
      for (let j = i + 1; j <= hi; j++) {
        const p = state.points[j];
        if (p.color === color && p.count > 0) return false;
      }
      return true;
    }
    if (i + d < 24) return false;
    if (d === 24 - i) return true;
    for (let j = lo; j < i; j++) {
      const p = state.points[j];
      if (p.color === color && p.count > 0) return false;
    }
    return true;
  }

  function stepTo(i, d, color) {
    // returns { to, bearOff } for a single die d from point i (or 'bar' handled separately)
    const to = color === W ? i - d : i + d;
    if (to >= 0 && to < 24) return { to, bearOff: false };
    if (canBearOff(i, d, color)) return { to: 'off', bearOff: true };
    return null;
  }

  function computeLegal() {
    const color = state.turn;
    const moves = [];
    const seen = new Set();
    // single-die moves
    state.dice.forEach((slot, idx) => {
      if (slot.used || seen.has(slot.value)) return;
      seen.add(slot.value);
      const d = slot.value;
      if (state.bar[color] > 0) {
        const to = color === W ? 24 - d : d - 1;
        if (canLand(to, color)) moves.push({ from: 'bar', to, value: d, slot: idx });
        return;
      }
      for (let i = 0; i < 24; i++) {
        const p = state.points[i];
        if (p.color !== color || p.count === 0) continue;
        const to = color === W ? i - d : i + d;
        if (to >= 0 && to < 24) {
          if (canLand(to, color)) moves.push({ from: i, to, value: d, slot: idx });
        } else if (canBearOff(i, d, color)) {
          moves.push({ from: i, to: 'off', value: d, slot: idx });
        }
      }
    });

    // compound moves: use two dice on the same checker in one action
    const unusedSlots = state.dice.map((s, idx) => (s.used ? null : idx)).filter(x => x !== null);
    if (state.bar[color] === 0 && unusedSlots.length >= 2) {
      const tried = new Set();
      for (let i = 0; i < 24; i++) {
        const p = state.points[i];
        if (p.color !== color || p.count === 0) continue;
        for (const a of unusedSlots) {
          for (const b of unusedSlots) {
            if (a === b) continue;
            const d1 = state.dice[a].value;
            const d2 = state.dice[b].value;
            // first step
            const s1 = stepTo(i, d1, color);
            if (!s1) continue;
            if (s1.bearOff) continue; // checker leaves board, can't continue
            const i1 = s1.to;
            if (!canLand(i1, color)) continue;
            // second step
            const s2 = stepTo(i1, d2, color);
            if (!s2) continue;
            const finalTo = s2.to;
            if (finalTo !== 'off' && !canLand(finalTo, color)) continue;
            const key = i + '>' + finalTo + ':' + a + ',' + b;
            if (tried.has(key)) continue;
            tried.add(key);
            moves.push({ from: i, to: finalTo, value: d1 + d2, slot: a, slots: [a, b], compound: true, intermediate: i1 });
          }
        }
      }
      // bar entry compound: first die enters from bar, second moves the checker
      if (state.bar[color] > 0) {
        for (const a of unusedSlots) {
          for (const b of unusedSlots) {
            if (a === b) continue;
            const d1 = state.dice[a].value;
            const d2 = state.dice[b].value;
            const entryTo = color === W ? 24 - d1 : d1 - 1;
            if (entryTo < 0 || entryTo >= 24) continue;
            if (!canLand(entryTo, color)) continue;
            const s2 = stepTo(entryTo, d2, color);
            if (!s2) continue;
            const finalTo = s2.to;
            if (finalTo !== 'off' && !canLand(finalTo, color)) continue;
            const key = 'bar>' + finalTo + ':' + a + ',' + b;
            if (tried.has(key)) continue;
            tried.add(key);
            moves.push({ from: 'bar', to: finalTo, value: d1 + d2, slot: a, slots: [a, b], compound: true, intermediate: entryTo });
          }
        }
      }
    }

    state.legal = moves;
  }

  function pipCount(color) {
    let pips = 0;
    for (let i = 0; i < 24; i++) {
      const pt = state.points[i];
      if (pt.color === color) {
        const dist = color === W ? (i + 1) : (24 - i);
        pips += dist * pt.count;
      }
    }
    pips += state.bar[color] * 25;
    return pips;
  }

  function evaluate(color) {
    const opp = color === W ? B : W;
    let score = 0;
    const ownPips = pipCount(color);
    const oppPips = pipCount(opp);
    score += (oppPips - ownPips);
    score += state.off[color] * 12;
    score -= state.off[opp] * 12;
    score -= state.bar[color] * 60;
    score += state.bar[opp] * 50;
    // made points and blots
    for (let i = 0; i < 24; i++) {
      const pt = state.points[i];
      if (pt.count === 0) continue;
      if (pt.color === color) {
        if (pt.count >= 2) {
          const home = color === W ? (i < 6) : (i >= 18);
          score += home ? 6 : 4;
        } else {
          score -= 10;
        }
      }
    }
    // prime bonus: longest run of made points
    let run = 0, maxRun = 0;
    for (let i = 0; i < 24; i++) {
      const pt = state.points[i];
      if (pt.color === color && pt.count >= 2) { run++; if (run > maxRun) maxRun = run; }
      else run = 0;
    }
    if (maxRun >= 3) score += maxRun * 4;
    return score;
  }

  function bestMove() {
    if (!state.legal || state.legal.length === 0) return null;
    const color = state.turn;
    const snap = snapshotState();
    const savedHistory = state.history ? state.history.slice() : [];
    let best = null, bestScore = -Infinity;
    for (const m of state.legal) {
      // restore to original
      Object.assign(state, {
        turn: snap.turn, phase: snap.phase, bar: { w: snap.bar.w, b: snap.bar.b },
        off: { w: snap.off.w, b: snap.off.b }, winner: snap.winner, selected: snap.selected ? { from: snap.selected.from } : null,
        anim: null
      });
      state.points = snap.points.map(p => ({ color: p.color, count: p.count }));
      state.dice = snap.dice.map(d => ({ value: d.value, used: d.used }));
      state.rolled = snap.rolled ? snap.rolled.slice() : null;
      state.legal = snap.legal.slice();
      state.history = savedHistory.slice();
      // apply move
      doMove(m);
      const sc = evaluate(color);
      if (sc > bestScore) { bestScore = sc; best = m; }
    }
    // restore original state
    Object.assign(state, {
      turn: snap.turn, phase: snap.phase, bar: { w: snap.bar.w, b: snap.bar.b },
      off: { w: snap.off.w, b: snap.off.b }, winner: snap.winner, selected: snap.selected ? { from: snap.selected.from } : null,
      anim: null
    });
    state.points = snap.points.map(p => ({ color: p.color, count: p.count }));
    state.dice = snap.dice.map(d => ({ value: d.value, used: d.used }));
    state.rolled = snap.rolled ? snap.rolled.slice() : null;
    state.legal = snap.legal.slice();
    state.history = savedHistory.slice();
    computeLegal();
    return best;
  }

  function autoPlay() {
    if (state.phase !== 'move' || state.winner) return;
    if (!state.legal || state.legal.length === 0) { endTurn(); return; }
    const m = bestMove();
    if (!m) { endTurn(); return; }
    if (moveTimer) { clearTimeout(moveTimer); moveTimer = null; }
    stopMoveCountdown();
    doMove(m);
    if (state.winner) return;
    setTimeout(() => {
      if (state.phase === 'move' && !state.winner) autoPlay();
      else if (state.phase === 'move' && state.legal && state.legal.length === 0) endTurn();
    }, 800);
  }

  function endTurn() {
    if (state.winner) return;
    if (endTurnTimer) { clearTimeout(endTurnTimer); endTurnTimer = null; }
    if (moveTimer) { clearTimeout(moveTimer); moveTimer = null; }
    stopMoveCountdown();
    state.history = [];
    stopUndoCountdown();
    state.turn = state.turn === W ? B : W;
    state.phase = 'roll';
    state.dice = [];
    state.rolled = null;
    state.idleFaces = [randDie(), randDie()];
    state.legal = [];
    state.selected = null;
    if (rollTimer) { clearTimeout(rollTimer); rollTimer = null; }
    render();
    if (!state.winner && (!onlineMode || myColor === state.turn)) {
      rollTimer = setTimeout(() => {
        if (state.phase === 'roll' && !state.winner) startRoll();
      }, 8000);
      startRollCountdown(8000);
    }
  }

  function applySingleStep(mFrom, mTo, color) {
    // move one checker from mFrom to mTo, handling hits; returns position for animation (only final caller animates)
    let fromPos;
    if (mFrom === 'bar') fromPos = barPos(color, state.bar[color] - 1);
    else fromPos = stackPos(mFrom, state.points[mFrom].count - 1);

    if (mFrom === 'bar') {
      state.bar[color]--;
    } else {
      const p = state.points[mFrom];
      p.count--;
      if (p.count === 0) p.color = null;
    }

    if (mTo === 'off') {
      state.off[color]++;
    } else {
      const p = state.points[mTo];
      if (p.color && p.color !== color && p.count === 1) {
        state.bar[p.color]++;
        p.color = null;
        p.count = 0;
      }
      if (p.count === 0) {
        p.color = color;
        p.count = 1;
      } else {
        p.count++;
      }
    }
    return fromPos;
  }

  function snapshotState() {
    return {
      turn: state.turn,
      phase: state.phase,
      bar: { w: state.bar.w, b: state.bar.b },
      off: { w: state.off.w, b: state.off.b },
      points: state.points.map(p => ({ color: p.color, count: p.count })),
      dice: state.dice.map(d => ({ value: d.value, used: d.used })),
      rolled: state.rolled ? state.rolled.slice() : null,
      selected: state.selected ? { from: state.selected.from } : null,
      legal: state.legal.slice(),
      winner: state.winner,
      anim: null
    };
  }

  function doMove(m) {
    if (!state.history) state.history = [];
    state.history.push(snapshotState());
    const color = state.turn;
    let fromPos;
    if (m.from === 'bar') fromPos = barPos(color, state.bar[color] - 1);
    else fromPos = stackPos(m.from, state.points[m.from].count - 1);

    if (m.compound) {
      // apply first step silently (handles hits at intermediate)
      applySingleStep(m.from, m.intermediate, color);
      // apply second step
      let finalToPos;
      if (m.to === 'off') {
        finalToPos = trayPos(color, state.off[color]);
        state.off[color]++;
      } else {
        const p = state.points[m.to];
        if (p.color && p.color !== color && p.count === 1) {
          state.bar[p.color]++;
          p.color = null;
          p.count = 0;
        }
        if (p.count === 0) {
          p.color = color;
          p.count = 1;
        } else {
          p.count++;
        }
        finalToPos = stackPos(m.to, p.count - 1);
      }
      // checker leaves intermediate point
      if (m.intermediate !== 'off' && m.intermediate !== m.from) {
        const ip = state.points[m.intermediate];
        if (ip.count > 0) {
          ip.count--;
          if (ip.count === 0) ip.color = null;
        }
      }
      for (const sl of m.slots) state.dice[sl].used = true;
      state.selected = null;
      const toPosFinal = (m.to === 'off') ? trayPos(color, state.off[color] - 1) : stackPos(m.to, state.points[m.to].count - 1);
      state.anim = { fromPos, toPos: toPosFinal, key: (m.to === 'off' ? 'off' + color : 'p' + m.to) };
    } else {
      if (m.from === 'bar') {
        state.bar[color]--;
      } else {
        const p = state.points[m.from];
        p.count--;
        if (p.count === 0) p.color = null;
      }
      let toPos, key;
      if (m.to === 'off') {
        toPos = trayPos(color, state.off[color]);
        state.off[color]++;
        key = 'off' + color;
      } else {
        const p = state.points[m.to];
        if (p.color && p.color !== color && p.count === 1) {
          state.bar[p.color]++;
          p.color = null;
          p.count = 0;
        }
        if (p.count === 0) {
          p.color = color;
          p.count = 1;
        } else {
          p.count++;
        }
        toPos = stackPos(m.to, p.count - 1);
        key = 'p' + m.to;
      }
      state.dice[m.slot].used = true;
      state.selected = null;
      state.anim = { fromPos, toPos, key };
    }

    if (onlineMode && !receivingRemote && myColor === state.turn && conn && conn.open) {
      broadcast({ type: 'move', move: m });
    }

    if (state.off[color] === 15) {
      state.winner = color;
      state.phase = 'over';
      render();
      return;
    }

    computeLegal();
    if (state.legal.length === 0) {
      stopMoveCountdown();
      if (moveTimer) { clearTimeout(moveTimer); moveTimer = null; }
      render();
      if (endTurnTimer) clearTimeout(endTurnTimer);
      endTurnTimer = setTimeout(() => {
        if (state.phase === 'move' && !state.winner) endTurn();
      }, 1500);
      startUndoCountdown(1500);
      return;
    }
    if (endTurnTimer) { clearTimeout(endTurnTimer); endTurnTimer = null; }
    stopUndoCountdown();
    if (moveTimer) { clearTimeout(moveTimer); moveTimer = null; }
    if (!onlineMode || myColor === state.turn) {
      moveTimer = setTimeout(() => {
        if (state.phase === 'move' && !state.winner) autoPlay();
      }, 10000);
      startMoveCountdown(10000);
    } else {
      stopMoveCountdown();
    }
    render();
  }

  function undo() {
    if (!state.history || state.history.length === 0) return;
    if (state.phase !== 'move' || state.winner) return;
    if (endTurnTimer) { clearTimeout(endTurnTimer); endTurnTimer = null; }
    if (rollTimer) { clearTimeout(rollTimer); rollTimer = null; }
    stopUndoCountdown();
    const snap = state.history.pop();
    state.turn = snap.turn;
    state.phase = snap.phase;
    state.bar = { w: snap.bar.w, b: snap.bar.b };
    state.off = { w: snap.off.w, b: snap.off.b };
    state.points = snap.points.map(p => ({ color: p.color, count: p.count }));
    state.dice = snap.dice.map(d => ({ value: d.value, used: d.used }));
    state.rolled = snap.rolled ? snap.rolled.slice() : null;
    state.selected = snap.selected ? { from: snap.selected.from } : null;
    state.legal = snap.legal.slice();
    state.winner = snap.winner;
    state.anim = null;
    if (moveTimer) { clearTimeout(moveTimer); moveTimer = null; }
    stopMoveCountdown();
    render();
    if (state.phase === 'move' && state.legal && state.legal.length > 0 && !state.winner) {
      moveTimer = setTimeout(() => {
        if (state.phase === 'move' && !state.winner) endTurn();
      }, 10000);
      startMoveCountdown(10000);
    }
  }

  // ---------- dice ----------

  function randDie() {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return (a[0] % 6) + 1;
  }

  const PIPS = {
    1: [[0, 0]],
    2: [[-1, -1], [1, 1]],
    3: [[-1, -1], [0, 0], [1, 1]],
    4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
    5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
    6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]
  };

  function pipsSvg(value) {
    if (!value || !PIPS[value]) return '';
    const o = 8.5;
    return PIPS[value].map(([a, b]) =>
      `<circle cx="${a * o}" cy="${b * o}" r="3.4" fill="#f6f2e8"/>` +
      `<circle cx="${a * o - 0.7}" cy="${b * o - 0.7}" r="1" fill="#ffffff" opacity=".75"/>`
    ).join('');
  }

  function dieDim(i) {
    if (state.phase !== 'move' || !state.rolled) return false;
    const v = state.rolled[i];
    return !state.dice.some(s => s.value === v && !s.used);
  }

  function startRoll() {
    if (state.phase !== 'roll' || rolling) return;
    rolling = true;
    if (rollTimer) { clearTimeout(rollTimer); rollTimer = null; }
    stopRollCountdown();
    if (moveTimer) { clearTimeout(moveTimer); moveTimer = null; }
    stopMoveCountdown();
    if (endTurnTimer) { clearTimeout(endTurnTimer); endTurnTimer = null; }
    state.history = [];
    const gen = state.gen;
    const final = [randDie(), randDie()];
    state.phase = 'rolling';
    state.rollingFaces = null;
    render();

    for (let i = 0; i < 2; i++) {
      const el = dieEls[i];
      if (!el) continue;
      el.classList.remove('dim');
      const v = final[i];
      const cur = dieRot[i];
      const nX = Math.ceil((cur.x - SHOW[v][0]) / 360) + 2 + Math.floor(Math.random() * 2);
      const nY = Math.ceil((cur.y - SHOW[v][1]) / 360) + 2 + Math.floor(Math.random() * 2);
      const tX = SHOW[v][0] + 360 * nX;
      const tY = SHOW[v][1] + 360 * nY;
      el.animate([
        { transform: `translate(-50%, -50%) rotateX(${cur.x}deg) rotateY(${cur.y}deg)`, offset: 0 },
        { transform: `translate(-50%, -50%) rotateX(${tX * 0.3}deg) rotateY(${tY * 0.3}deg)`, offset: 0.25 },
        { transform: `translate(-50%, -50%) rotateX(${tX * 0.62}deg) rotateY(${tY * 0.62}deg)`, offset: 0.5 },
        { transform: `translate(-50%, -50%) rotateX(${tX * 0.85}deg) rotateY(${tY * 0.85}deg)`, offset: 0.78 },
        { transform: `translate(-50%, -50%) rotateX(${tX}deg) rotateY(${tY}deg)`, offset: 1 }
      ], { duration: 900, easing: 'cubic-bezier(.18,.75,.32,1)', fill: 'forwards' });
      dieRot[i] = { x: tX, y: tY };
    }

    setTimeout(() => {
      if (state.gen !== gen) return;
      finishRoll(final, gen);
    }, 920);
  }

  function finishRoll(final, gen) {
    if (state.gen !== gen) return;
    rolling = false;
    state.rollingFaces = null;
    state.rolled = final.slice();
    state.dice = final[0] === final[1]
      ? [0, 1, 2, 3].map(() => ({ value: final[0], used: false }))
      : final.map(v => ({ value: v, used: false }));
    state.phase = 'move';
    state.selected = null;
    // persist final orientation (reset full turns to base)
    for (let i = 0; i < 2; i++) {
      const el = dieEls[i];
      if (el) {
        el.style.transform = showTransform(final[i]);
        dieRot[i] = { x: SHOW[final[i]][0], y: SHOW[final[i]][1] };
      }
    }
    computeLegal();
    if (onlineMode && !receivingRemote && myColor === state.turn && conn && conn.open) {
      broadcast({ type: 'roll', dice: final.slice() });
    }
    if (state.legal.length === 0) {
      stopMoveCountdown();
      if (moveTimer) { clearTimeout(moveTimer); moveTimer = null; }
      render();
      setTimeout(() => {
        if (state.phase === 'move' && !state.winner) endTurn();
      }, 1000);
      startUndoCountdown(1000);
      return;
    }
    if (moveTimer) { clearTimeout(moveTimer); moveTimer = null; }
    if (!onlineMode || myColor === state.turn) {
      moveTimer = setTimeout(() => {
        if (state.phase === 'move' && !state.winner) autoPlay();
      }, 10000);
      startMoveCountdown(10000);
    } else {
      stopMoveCountdown();
    }
    render();
  }

  // ---------- drawing ----------

  function defs() {
    return `
      <linearGradient id="tileRim" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#e3a970"/>
        <stop offset="1" stop-color="#c78b54"/>
      </linearGradient>
      <linearGradient id="woodTile" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#f0bd88"/>
        <stop offset=".5" stop-color="#eab37b"/>
        <stop offset="1" stop-color="#dda268"/>
      </linearGradient>
      <pattern id="grain" width="90" height="26" patternUnits="userSpaceOnUse">
        <path d="M0 7 Q 22 3 45 7 T 90 7" fill="none" stroke="#b9793f" stroke-width="1.2" opacity=".13"/>
        <path d="M0 18 Q 25 21 48 18 T 90 18" fill="none" stroke="#b9793f" stroke-width="1" opacity=".09"/>
      </pattern>
      <linearGradient id="triL" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#f9d9ac"/>
        <stop offset="1" stop-color="#efc38c"/>
      </linearGradient>
      <linearGradient id="triD" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#b78456"/>
        <stop offset="1" stop-color="#9a6840"/>
      </linearGradient>
      <linearGradient id="hintGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffd15c" stop-opacity=".95"/>
        <stop offset="1" stop-color="#f2a93b" stop-opacity=".55"/>
      </linearGradient>
      <linearGradient id="trayGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#f2ede4"/>
        <stop offset="1" stop-color="#e6dfd2"/>
      </linearGradient>
      <radialGradient id="ck-w" cx=".35" cy=".28" r=".85">
        <stop offset="0" stop-color="#f7f4ed"/>
        <stop offset=".6" stop-color="#eae5da"/>
        <stop offset="1" stop-color="#cec6b6"/>
      </radialGradient>
      <linearGradient id="ck-w-e" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#f0ece3"/>
        <stop offset="1" stop-color="#bab2a2"/>
      </linearGradient>
      <radialGradient id="ck-b" cx=".35" cy=".28" r=".85">
        <stop offset="0" stop-color="#585858"/>
        <stop offset=".55" stop-color="#2f2f2f"/>
        <stop offset="1" stop-color="#131313"/>
      </radialGradient>
      <linearGradient id="ck-b-e" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#424242"/>
        <stop offset="1" stop-color="#0c0c0c"/>
      </linearGradient>
      <linearGradient id="dieEdge" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#7c2828"/>
        <stop offset="1" stop-color="#3a0e0e"/>
      </linearGradient>
      <linearGradient id="dieFace" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#6e2222"/>
        <stop offset="1" stop-color="#451212"/>
      </linearGradient>
    `;
  }

  function checkerSvg(color, cx, cy, attrs, moved, ring, side) {
    if (side) {
      return `<g class="checker ${color}" ${attrs} transform="translate(${cx},${cy})">
        <ellipse cx="2" cy="8" rx="12" ry="4" fill="#3a2a15" opacity=".28"/>
        <g class="body${moved ? ' moved' : ''}">
          ${ring ? '<ellipse rx="14" ry="38" fill="none" stroke="#e0a53e" stroke-width="2.4" opacity=".95"/>' : ''}
          <ellipse rx="10" ry="34" fill="url(#ck-${color}-e)"/>
          <ellipse rx="8" ry="30" fill="url(#ck-${color})"/>
          <ellipse rx="6" ry="22" fill="none" stroke="${color === 'w' ? '#00000014' : '#ffffff1a'}" stroke-width="1.2"/>
          <ellipse cx="-3" cy="-10" rx="4" ry="8" fill="#fff" opacity="${color === 'w' ? '.55' : '.22'}"/>
        </g>
      </g>`;
    }
    return `<g class="checker ${color}" ${attrs} transform="translate(${cx},${cy})">
      <ellipse cx="1" cy="5" rx="33" ry="14" fill="#3a2a15" opacity=".28"/>
      <g class="body${moved ? ' moved' : ''}">
        ${ring ? '<circle r="41" fill="none" stroke="#e0a53e" stroke-width="2.4" opacity=".95"/>' : ''}
        <circle r="38" fill="url(#ck-${color}-e)"/>
        <circle r="34" fill="url(#ck-${color})"/>
        <circle r="25" fill="none" stroke="${color === 'w' ? '#00000014' : '#ffffff1a'}" stroke-width="1.2"/>
        <ellipse cx="-9" cy="-13" rx="12" ry="6" fill="#fff" opacity="${color === 'w' ? '.55' : '.22'}"/>
      </g>
    </g>`;
  }

  function dieSvg(x, y, value, i, dim, rot) {
    return `<g class="die${dim ? ' dim' : ''}">
      <g transform="translate(${x},${y})">
        <g class="die-body">
          <g transform="rotate(${rot})">
            <rect x="-16" y="-12" width="34" height="34" rx="8" fill="#000" opacity=".4"/>
            <rect x="-17" y="-17" width="34" height="34" rx="8" fill="url(#dieEdge)"/>
            <rect x="-15.5" y="-15.5" width="31" height="31" rx="7" fill="url(#dieFace)"/>
            <g class="pips">${pipsSvg(value)}</g>
          </g>
        </g>
      </g>
    </g>`;
  }

  const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  function fa(n) {
    return String(n).replace(/\d/g, d => FA_DIGITS[+d]);
  }
  function name(color) {
    return playerName;
  }

  function setStatus() {
    if (state.winner) {
      statusEl.textContent = `بازی تمام شد — ${name(state.winner)} برد`;
      return;
    }
    if (state.phase === 'rolling') {
      statusEl.textContent = `نوبت ${name(state.turn)} — تاس می‌چرخد…`;
      return;
    }
    if (state.phase === 'roll') {
      statusEl.textContent = `نوبت ${name(state.turn)} — تاس را پرتاب کن`;
      return;
    }
    const dv = state.rolled ? ` (${fa(state.rolled[0])} و ${fa(state.rolled[1])})` : '';
    if (state.legal.length === 0) {
      statusEl.textContent = `نوبت ${name(state.turn)}${dv} — حرکتی نیست`;
      return;
    }
    if (state.selected) {
      statusEl.textContent = `نوبت ${name(state.turn)}${dv} — خانه مقصد را بزن`;
      return;
    }
    statusEl.textContent = `نوبت ${name(state.turn)}${dv} — یک مهره را انتخاب کن`;
  }

  function render() {
    const color = state.turn;
    const sel = state.selected;
    const fromSel = sel ? sel.from : null;
    const targets = new Set();
    let offTarget = false;
    if (sel) {
      for (const m of state.legal) {
        if (m.from !== fromSel) continue;
        if (m.to === 'off') offTarget = true;
        else targets.add(m.to);
      }
    }
    const movable = new Set(state.phase === 'move' ? state.legal.map(m => m.from) : []);

    let s = `<defs>${defs()}</defs>`;

    // Two rounded wood tiles with a gap in the middle (the bar)
    for (const tx of [TILE_L, TILE_R]) {
      s += `<rect x="${tx + 2}" y="19" width="${TILE_W}" height="890" rx="26" fill="#000000" opacity=".12"/>`;
      s += `<rect x="${tx}" y="12" width="${TILE_W}" height="890" rx="24" fill="url(#tileRim)"/>`;
      s += `<rect x="${tx + 4}" y="17" width="${TILE_W - 8}" height="878" rx="20" fill="url(#woodTile)"/>`;
      s += `<rect x="${tx + 4}" y="17" width="${TILE_W - 8}" height="878" rx="20" fill="url(#grain)"/>`;
    }

    // Off trays above the board: black (player 2) on the left, white (player 1) on the right
    for (const c of [B, W]) {
      const x = c === B ? 12 : 582;
      const ready = !!sel && offTarget && c === color;
      s += `<g class="tray${ready ? ' ready' : ''}" data-off="${c}">` +
        `<rect x="${x}" y="-68" width="480" height="70" rx="12" fill="url(#trayGrad)" stroke="${ready ? '#e0a53e' : '#dad3c6'}" stroke-width="${ready ? 3 : 1.5}"/>` +
        `</g>`;
    }

    if (fromSel === 'bar') {
      s += `<rect x="${BAR_X - 22}" y="58" width="44" height="653" rx="16" fill="none" stroke="#e0a53e" stroke-width="3"/>`;
    }

    for (let i = 0; i < 24; i++) {
      const v = visual(i);
      const cx = colCenter(v.col);
      const pts = v.row === 'top'
        ? `${cx - 37},64 ${cx + 37},64 ${cx},424`
        : `${cx - 37},858 ${cx + 37},858 ${cx},498`;
      const light = v.row === 'top' ? v.col % 2 === 0 : v.col % 2 === 1;
      const isSel = fromSel === i;
      const isT = targets.has(i);
      s += `<g class="point" data-point="${i}">`;
      s += `<polygon points="${pts}" fill="url(#tri${light ? 'L' : 'D'})"${isSel ? ' stroke="#e0a53e" stroke-width="3"' : ''}/>`;
      if (isT) s += `<polygon class="hint" points="${pts}" fill="url(#hintGrad)" pointer-events="none"/>`;
      s += `</g>`;
    }

    for (let i = 0; i < 24; i++) {
      const p = state.points[i];
      if (!p.count) continue;
      for (let k = 0; k < p.count; k++) {
        const pos = stackPos(i, k);
        const top = k === p.count - 1;
        const moved = top && state.anim && state.anim.key === 'p' + i;
        const ring = top && movable.has(i);
        s += checkerSvg(p.color, pos.cx, pos.cy, `data-from="${i}"`, moved, ring);
      }
    }

    for (const c of [W, B]) {
      for (let k = 0; k < state.bar[c]; k++) {
        const pos = barPos(c, k);
        const ring = k === state.bar[c] - 1 && movable.has('bar');
        s += checkerSvg(c, pos.cx, pos.cy, 'data-from="bar"', false, ring);
      }
    }

    for (const c of [W, B]) {
      for (let k = 0; k < state.off[c]; k++) {
        const pos = trayPos(c, k);
        const top = k === state.off[c] - 1;
        const moved = top && state.anim && state.anim.key === 'off' + c;
        s += checkerSvg(c, pos.cx, pos.cy, 'pointer-events="none"', moved, false, true);
      }
    }

    svg.innerHTML = s;
    afterRender();
    updateDice();
  }

  function updateDice() {
    for (let i = 0; i < 2; i++) {
      const el = dieEls[i];
      if (!el) continue;
      const dim = state.phase === 'move' && dieDim(i);
      el.classList.toggle('dim', !!dim);
      if (rolling || state.phase === 'rolling') continue;
      let v;
      if (state.phase === 'move' || state.phase === 'over') {
        v = state.rolled ? state.rolled[i] : (state.idleFaces ? state.idleFaces[i] : 1);
      } else {
        v = state.idleFaces ? state.idleFaces[i] : 1;
      }
      el.style.transform = showTransform(v);
      dieRot[i] = { x: SHOW[v][0], y: SHOW[v][1] };
    }
  }

  function afterRender() {
    setStatus();
    statusEl.classList.toggle('turn-b', !state.winner && state.turn === B);
    rollBtn.disabled = state.phase !== 'roll' || rolling || (onlineMode && myColor !== state.turn);
    rollBtn.textContent = state.phase === 'rolling' ? 'تاس می‌چرخد…' : (state.phase === 'move' ? 'حرکت' : 'پرتاب تاس');
    if (undoBtn) undoBtn.disabled = state.phase !== 'move' || !state.history || state.history.length === 0 || onlineMode;

    winnerEl.classList.toggle('hidden', !state.winner);
    if (state.winner) winnerText.textContent = `${name(state.winner)} برد!`;

    if (state.anim) {
      const a = state.anim;
      state.anim = null;
      const body = svg.querySelector('.body.moved');
      if (body) {
        const dx = a.fromPos.cx - a.toPos.cx;
        const dy = a.fromPos.cy - a.toPos.cy;
        body.animate([
          { transform: `translate(${dx}px,${dy}px)` },
          { transform: 'translate(0px,0px)' }
        ], { duration: 240, easing: 'cubic-bezier(.2,.8,.3,1)' });
      }
    }
  }

  // ---------- input ----------

  let suppressClick = false;

  svg.addEventListener('click', (e) => {
    if (suppressClick) return;
    if (state.phase !== 'move' || rolling) return;
    const t = e.target.closest('[data-from],[data-point],[data-off]');
    if (!t) return;
    const color = state.turn;
    const sel = state.selected;

    if (t.hasAttribute('data-off')) {
      if (t.getAttribute('data-off') !== color || !sel) return;
      const m = state.legal.find(x => x.from === sel.from && x.to === 'off');
      if (m) doMove(m);
      return;
    }

    if (t.hasAttribute('data-from')) {
      const f = t.getAttribute('data-from');
      const from = f === 'bar' ? 'bar' : +f;
      if (sel) {
        if (from !== sel.from) {
          const m = state.legal.find(x => x.from === sel.from && x.to === from);
          if (m) { doMove(m); return; }
        } else {
          state.selected = null;
          render();
          return;
        }
      }
      if (state.legal.some(x => x.from === from)) {
        state.selected = { from };
        render();
      }
      return;
    }

    if (t.hasAttribute('data-point')) {
      const i = +t.getAttribute('data-point');
      if (sel) {
        const m = state.legal.find(x => x.from === sel.from && x.to === i);
        if (m) { doMove(m); return; }
      }
      if (state.legal.some(x => x.from === i)) {
        state.selected = { from: i };
        render();
      }
    }
  });

  // ---------- drag and drop ----------

  let drag = null;

  function svgPoint(e) {
    const p = svg.createSVGPoint();
    p.x = e.clientX;
    p.y = e.clientY;
    const m = svg.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const q = p.matrixTransform(m.inverse());
    return { x: q.x, y: q.y };
  }

  function dropElementAt(x, y) {
    const el = document.elementFromPoint(x, y);
    return el ? el.closest('[data-point],[data-off],[data-from]') : null;
  }

  function tryDrop(from, el) {
    if (!el) return false;
    const color = state.turn;
    if (el.hasAttribute('data-off')) {
      if (el.getAttribute('data-off') !== color) return false;
      const m = state.legal.find(x => x.from === from && x.to === 'off');
      if (m) { doMove(m); return true; }
      return false;
    }
    let to;
    if (el.hasAttribute('data-point')) {
      to = +el.getAttribute('data-point');
    } else {
      const f = el.getAttribute('data-from');
      to = f === 'bar' ? 'bar' : +f;
    }
    const m = state.legal.find(x => x.from === from && x.to === to);
    if (m) { doMove(m); return true; }
    return false;
  }

  svg.addEventListener('pointerdown', (e) => {
    if (state.phase !== 'move' || rolling || e.button > 0) return;
    const t = e.target.closest('[data-from]');
    if (!t) return;
    const f = t.getAttribute('data-from');
    const from = f === 'bar' ? 'bar' : +f;
    if (!state.legal.some(x => x.from === from)) return;
    drag = { from, id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false, ghost: null };
  });

  window.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved) {
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 7) return;
      drag.moved = true;
      suppressClick = true;
      state.selected = { from: drag.from };
      render();
      svg.classList.add('dragging');
      const els = svg.querySelectorAll(`[data-from="${drag.from}"]`);
      if (els.length) els[els.length - 1].classList.add('lifted');
      const p = svgPoint(e);
      const tmp = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      tmp.innerHTML = checkerSvg(state.turn, p.x, p.y, 'data-ghost="1"', false, false);
      const g = tmp.firstElementChild;
      g.classList.add('drag-ghost');
      svg.appendChild(g);
      drag.ghost = g;
    }
    if (drag.ghost) {
      const p = svgPoint(e);
      drag.ghost.setAttribute('transform', `translate(${p.x},${p.y})`);
    }
    e.preventDefault();
  });

  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (!d.moved) return; // plain click: let the click handler run
    if (d.ghost) d.ghost.remove();
    svg.classList.remove('dragging');
    const ok = tryDrop(d.from, dropElementAt(e.clientX, e.clientY));
    if (!ok) render();
    setTimeout(() => { suppressClick = false; }, 80);
  }

  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (!d.moved) return;
    if (d.ghost) d.ghost.remove();
    svg.classList.remove('dragging');
    render();
    suppressClick = false;
  });

  rollBtn.addEventListener('click', startRoll);
  undoBtn.addEventListener('click', undo);
  if (restartBtn) restartBtn.addEventListener('click', reset);
  againBtn.addEventListener('click', reset);

  // Grid overlay (temporary, for layout reference)
  const gridOverlay = document.getElementById('gridOverlay');
  function buildGrid() {
    if (!gridOverlay) return;
    gridOverlay.innerHTML = '';
    const cols = 10;
    const cellSize = window.innerWidth / cols;
    const rows = Math.ceil(window.innerHeight / cellSize);
    const total = cols * rows;
    const frag = document.createDocumentFragment();
    for (let i = 1; i <= total; i++) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.textContent = String(i);
      frag.appendChild(cell);
    }
    gridOverlay.appendChild(frag);
  }
  if (gridOverlay) {
    buildGrid();
    window.addEventListener('resize', buildGrid);
  }

  // ---------- online multiplayer (PeerJS) ----------
  let peer = null;
  let conn = null;
  let onlineMode = false;
  let myColor = null; // W or B
  let isHost = false;

  const lobbyEl = document.getElementById('lobby');
  const btnLocal = document.getElementById('btnLocal');
  const btnCreate = document.getElementById('btnCreate');
  const btnJoin = document.getElementById('btnJoin');
  const btnJoinGo = document.getElementById('btnJoinGo');
  const lobbyCreate = document.getElementById('lobbyCreate');
  const lobbyJoin = document.getElementById('lobbyJoin');
  const roomCodeEl = document.getElementById('roomCode');
  const joinCodeEl = document.getElementById('joinCode');
  const lobbyStatusEl = document.getElementById('lobbyStatus');

  function hideLobby() { if (lobbyEl) lobbyEl.classList.add('hidden'); }
  function showLobby() { if (lobbyEl) lobbyEl.classList.remove('hidden'); }

  function broadcast(msg) {
    if (conn && conn.open) {
      try { conn.send(msg); } catch (e) { /* ignore */ }
    }
  }

  let receivingRemote = false;
  function handleMsg(msg) {
    if (!msg || !msg.type) return;
    if (msg.type === 'start') {
      receivingRemote = true;
      myColor = B;
      hideLobby();
      reset();
      state.turn = W;
      receivingRemote = false;
      return;
    }
    if (msg.type === 'roll') {
      if (state.phase !== 'roll') return;
      receivingRemote = true;
      state.phase = 'rolling';
      render();
      setTimeout(() => {
        if (state.gen !== state.gen) { receivingRemote = false; return; }
        rolling = false;
        state.rollingFaces = null;
        state.rolled = msg.dice.slice();
        state.dice = msg.dice[0] === msg.dice[1]
          ? [0,1,2,3].map(() => ({ value: msg.dice[0], used: false }))
          : msg.dice.map(v => ({ value: v, used: false }));
        state.phase = 'move';
        state.selected = null;
        computeLegal();
        if (state.legal.length === 0) {
          render();
          setTimeout(() => { if (state.phase === 'move' && !state.winner) endTurn(); }, 1000);
          startUndoCountdown(1000);
        } else {
          render();
        }
        receivingRemote = false;
      }, 920);
      return;
    }
    if (msg.type === 'move') {
      receivingRemote = true;
      const m = msg.move;
      if (m) {
        doMove(m);
      }
      receivingRemote = false;
      return;
    }
    if (msg.type === 'endTurn') {
      receivingRemote = true;
      endTurn();
      receivingRemote = false;
      return;
    }
    if (msg.type === 'reset') {
      receivingRemote = true;
      reset();
      receivingRemote = false;
      return;
    }
  }

  function setupConn(c) {
    conn = c;
    conn.on('data', handleMsg);
    conn.on('open', () => {
      if (isHost) {
        // host starts the game
        hideLobby();
        myColor = W;
        reset();
        broadcast({ type: 'start' });
      }
    });
    conn.on('close', () => {
      lobbyStatusEl.textContent = 'اتصال قطع شد';
      showLobby();
    });
  }

  if (btnLocal) {
    btnLocal.addEventListener('click', () => {
      onlineMode = false;
      hideLobby();
      reset();
    });
  }

  if (btnCreate) {
    btnCreate.addEventListener('click', () => {
      onlineMode = true;
      isHost = true;
      lobbyStatusEl.textContent = 'در حال ایجاد...';
      try {
        peer = new Peer();
        peer.on('open', (id) => {
          roomCodeEl.textContent = id;
          lobbyCreate.style.display = 'block';
          lobbyStatusEl.textContent = 'منتظر حریف...';
          const inviteUrl = 'https://t.me/IranMiniGamesBot?startapp=' + encodeURIComponent(id);
          const linkEl = document.getElementById('inviteLink');
          if (linkEl) linkEl.textContent = inviteUrl;
          const shareBtn = document.getElementById('btnShare');
          if (shareBtn) {
            shareBtn.onclick = () => {
              if (window.Telegram && window.Telegram.WebApp) {
                window.Telegram.WebApp.openTelegramLink('https://t.me/share/url?url=' + encodeURIComponent(inviteUrl) + '&text=' + encodeURIComponent('بازی تخته نرد - بیا بازی کنیم!'));
              } else {
                window.location.href = 'https://t.me/share/url?url=' + encodeURIComponent(inviteUrl) + '&text=' + encodeURIComponent('بازی تخته نرد - بیا بازی کنیم!');
              }
            };
          }
        });
        peer.on('connection', (c) => {
          setupConn(c);
        });
      } catch (e) {
        lobbyStatusEl.textContent = 'خطا در ایجاد: ' + e.message;
      }
    });
  }

  if (btnJoin) {
    btnJoin.addEventListener('click', () => {
      lobbyJoin.style.display = 'block';
    });
  }

  if (btnJoinGo) {
    btnJoinGo.addEventListener('click', () => {
      const code = (joinCodeEl.value || '').trim();
      if (!code) { lobbyStatusEl.textContent = 'کد را وارد کنید'; return; }
      onlineMode = true;
      isHost = false;
      lobbyStatusEl.textContent = 'در حال اتصال...';
      try {
        peer = new Peer();
        peer.on('open', () => {
          const c = peer.connect(code);
          setupConn(c);
        });
      } catch (e) {
        lobbyStatusEl.textContent = 'خطا: ' + e.message;
      }
    });
  }

  // auto-join via Telegram start_param
  const startParam = tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param;
  if (startParam) {
    onlineMode = true;
    isHost = false;
    showLobby();
    setTimeout(() => {
      try {
        peer = new Peer();
        peer.on('open', () => {
          const c = peer.connect(startParam);
          setupConn(c);
        });
      } catch (e) {
        lobbyStatusEl.textContent = 'خطا: ' + e.message;
      }
    }, 500);
  }

  // ---------- boot ----------
  reset();
  if (tg) {
    // inside Telegram, show lobby first
    showLobby();
  }
})();