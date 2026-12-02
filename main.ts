// Dawn Ridge — an early-momentum BTC bot for btc-race-24h-20261201-1800.
//
// The dev window for this round (1 Dec 02:00 to 2 Dec 02:00 Beijing, 1,440
// one-minute CBBTC bars) is a steady climb with one early dip: the price falls
// about 1.6% over the first ~150 bars, then rises about 3.6% to the end.
// Buy-and-hold makes +$25.26 on it and the kit's momentum baseline +$29.67,
// both with a single trade. The lesson is that the money here is in catching
// the turn early and then simply staying in — not in trading often.
//
// So this bot does exactly two things, and nothing else:
//   1. As soon as the 24-bar return turns positive by at least 20 bps, buy
//      with all the cash, in one order. Twenty-four bars is short enough to
//      catch the turn (on the dev window it fires around bar 155, just after
//      the dip bottoms), and +20 bps is high enough that flat chop does not
//      trigger it.
//   2. Once in, hold until the position has given back 250 bps (2.5%) from
//      its own peak value. The dev window's biggest mid-rally pullback is
//      about 194 bps, so a 250 bps stop rides through ordinary pullbacks
//      instead of selling the rally, while still getting out if the unseen
//      race window turns into a real sell-off. After an exit, the same entry
//      rule can fire again.
//
// Why one order, not a ladder: the pool is deep now (~$1.38M at freeze,
// ~$0.96M median on the dev window), so a $1,000 buy moves its own price
// only ~7-10 bps. A full round trip costs roughly 20-32 bps (4 bps fee +
// 2 bps slippage + impact, each way). Splitting the entry would save almost
// nothing and risks buying the second half higher. The EMA-cross baseline
// is the warning in the other direction: 72 trades on this window, -$107.
//
// Dev-window result with the kit's own fill model: +$36.51 net PnL, 1 trade,
// 1.9% maximum drawdown (see README.md). The neighbours of the chosen
// parameters (lookback 18/30, threshold +10/+30 bps, stop 200/300 bps) all
// score between +$31.34 and +$36.51, so this is a plateau, not a knife edge.
//
// Determinism: every decision is a pure function of the closes seen so far.
// Momentum is checked in float64 ratios; the trailing stop is checked in
// exact BigInt quote units. No randomness, no clock, no environment, no
// network, no files. Two runs on the same bars give the same orders.

import { runBars, type Bar, type BarsState, type BuyInput, type SellInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
/** Entry lookback, in bars (24 minutes). */
const LOOKBACK = 24;
/** Entry: 24-bar return must be at least this many bps. */
const ENTER_BPS = 20;
/** Exit: sell once the position value is this many bps below its peak. */
const TRAIL_BPS = 250n;
/** Slippage cap on every order, in bps past the close it was decided on. */
const MAX_SLIPPAGE_BPS = 100;

/** Every close seen so far, in bar order (a gap minute adds nothing). */
const closes: number[] = [];
/** Highest value the open position reached at a close, in quote units; 0 while flat. */
let peak = 0n;

/** Return of the latest close against the close `LOOKBACK` bars ago, in bps, or null. */
function returnBps(): number | null {
  const n = closes.length;
  if (n <= LOOKBACK) return null;
  return ((closes[n - 1]! / closes[n - 1 - LOOKBACK]!) - 1) * 10000;
}

await runBars({
  onBatch(state: BarsState, batch: { bars: Bar[] }) {
    for (const bar of batch.bars) {
      if (bar.symbol === SYMBOL) closes.push(Number(bar.c));
    }
    if (state.warmingUp) return [];

    const held = state.positions.get(SYMBOL);

    if (held !== undefined) {
      // Holding: update the peak, then check the trailing stop.
      const value = state.value(SYMBOL, held.qty);
      if (value > peak) peak = value;
      const fellBps = peak > 0n ? ((peak - value) * 10000n) / peak : 0n;
      if (fellBps >= TRAIL_BPS) {
        peak = 0n;
        const sell: SellInput = { side: 'sell', symbol: SYMBOL, qty: held.qty, max_slippage_bps: MAX_SLIPPAGE_BPS };
        return [sell];
      }
      return [];
    }

    // Flat: enter on the 24-bar momentum trigger, all cash, one order.
    // The buy is capped by the weight room as well as by the cash on hand:
    // caps.max_weight_bps is 10000 here, so the cap does not bind on this
    // competition, but the bot should never ask for more than the caps allow.
    peak = 0n;
    const r = returnBps();
    if (r === null || r < ENTER_BPS) return [];
    if (state.cash <= 0n) return [];
    const room = state.weightRoom(SYMBOL);
    const notional = state.cash < room ? state.cash : room;
    if (notional <= 0n) return [];
    const buy: BuyInput = { side: 'buy', symbol: SYMBOL, notional_quote_units: notional, max_slippage_bps: MAX_SLIPPAGE_BPS };
    return [buy];
  },
});
