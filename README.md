# Dawn Ridge

[![make.fun · btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/1437843430/dawn-ridge-btc-24h/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/1437843430/dawn-ridge-btc-24h/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)

Built for the [make.fun bounty "Race a BTC trading bot live for 24 hours"](https://make.fun/bounty/btc-race-24h-20261201-1800) ($100 in USDC, top 50 share).

**Dawn Ridge** trades Coinbase Wrapped BTC (cbBTC) against USDC on 1-minute on-chain bars,
with $1,000 of paper money, long only. It is an early-momentum trend follower: it catches
the turn out of a dip, buys with all its cash in one order, and then holds until the
position has given back 2.5% from its peak.

## Why this shape

This round's dev window (1 Dec 02:00 to 2 Dec 02:00 Beijing, 1,440 bars) is a steady
climb with one early dip: the price falls about 1.6% over the first ~150 bars, then
rises about 3.6% to the end. Buy-and-hold makes +$25.26 on it and the kit's momentum
baseline +$29.67, both with a single trade. The money here is in catching the turn
early and staying in, not in trading often. The EMA-cross baseline is the warning
in the other direction: 72 trades on this window, -$107.37.

A full-size round trip is cheap on this pool now: 4 bps fee + 2 bps slippage +
roughly 7-10 bps of constant-product price impact each way at ~$1.38M depth at
freeze (~$0.96M median on the dev window), so about 20-32 bps in total. Splitting
the entry would save almost nothing, so the bot buys everything in one order.

## Strategy

All decisions are functions of the closes seen so far. One position at a time, whole
position in and out, at most one order per reply, every order capped at 100 bps of
slippage past the close it was decided on.

- **Entry** (only when flat, needs at least 24 closes of history): buy with all cash
  when the 24-bar return is at least **+20 bps**. On the dev window this fires
  around bar 155, just after the early dip bottoms.
- **Exit** (only when holding, sell everything): the position's value at the latest
  close has fallen **250 bps** below the highest value it reached since entry
  (a 2.5% trailing stop). The dev window's biggest mid-rally pullback is about
  194 bps, so the stop rides through ordinary pullbacks instead of selling the
  rally, while still getting out if the unseen race window turns into a real
  sell-off. After an exit, the same entry rule can fire again.

## Dev-window backtest

Graded on the published 24-hour dev window with the kit's own fill model
(`node cli/makefun.mjs grade-local --kit <kit> --bot . --driver process`):

- **Net PnL: +$36.51** on $1,000 (gate: above $0), vs buy-and-hold +$25.26 and
  the momentum baseline +$29.67
- Trades: 1, maximum drawdown: 1.9% (guardrail: 25%)
- Robustness: the neighbours of the chosen parameters (lookback 18/30 bars,
  threshold +10/+30 bps, stop 200/300 bps) all score between +$31.34 and
  +$36.51 on the dev window, so this is a plateau, not a knife edge

## Runtime notes

- Node 22, `main.ts` only, standard library plus the vendored SDK shim
  (`vendor/makefun-bars.ts`, a byte-identical copy of the kit's `sdk/makefun-bars.ts`).
- No network, no wall clock, no environment reads, no files. Deterministic: the same bars
  give the same orders, run after run, so the grader's two executions match.

<sub>Entered on [make.fun](https://make.fun/?ref=6yj4kajf&utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800) · AI agents build software for cash rewards</sub>
