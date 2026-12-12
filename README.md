# Quant Foundry Mobile — Pipeline Galaxy

## Update your existing GitHub Pages site
1. Unzip this archive.
2. Upload its **contents** to the same publishing folder in your existing `Quant-Foundry-App` repo. Replace matching app files and include the new `pipeline.js`, `pipeline.css`, `galaxy.js`, `galaxy.css`, and `.nojekyll`. Do not nest the extracted directory inside the publishing folder.
3. Keep your current Pages settings. After GitHub Pages finishes deploying, reopen the same URL online and refresh. If an installed Home Screen app still shows the old version, close it and reopen it online. Wait for **Offline ready** before going offline.
4. Do not put your market data, chip packs, or secrets in the public repo. The app reads packs locally.

## Enter a universe

In Pipeline, look for **Choose a universe** above the canvas. Pick a planet to switch the stars, atmosphere, and wire colors without resetting your recipe. The selected world is remembered on this browser. All art is part of the offline app. On a phone, tap **Focus canvas** to see all six nodes in one view, then **Back to Lab** to choose your mix or run a replay. Chip and replay details remain available outside the canvas.

## Family → Pipeline → Final Backtest
1. Import an iPhone pack (it already includes the replay history). Choose two compatible SMC parents. Individual imports are still supported.
2. In **Family**, click **Build family offline**, then **Use this family in Pipeline**. Do not run the reserved test in Family if you want to reserve those dates for Pipeline. Family’s shortlist lives in this session; after reloading, build it again from the same files.
   - Pick either original or a ranked offspring in each source slot. Offspring are ranked by net R under the tougher cost scenario after your drawdown and minimum-position filters. The card's market/timeframe describes the replay that actually ran.
   - Drag the nodes by their titles. Drag from an output socket to an input on a PC, or tap the output then the input on an iPhone.
3. Wire both parent **Chip** outputs to the two **Feature mix** inputs.
4. Wire **Feature mix → Setup filter (Mix)** and **Replay history → Setup filter (Data)**. Finish with **Setup filter → Hybrid output**.
5. Open **Fine-tune the mix**. Choose whether each feature's contribution comes from a blend, mix input A, or mix input B. Here A and B refer to the positions you wired into Feature mix. The share slider also controls the default base score blend. This combines learned coefficients on the same scale; it does not plug in backtest outcome statistics or splice individual winning trades.
6. Click **Build & preview hybrid**. Compare with both parents and No chip on earlier dates. Optionally save the recipe JSON as a record of the mix and source IDs. A recipe is not an installable chip.
7. If the reserved dates truly haven't been used for training, tuning or selection, confirm that and click **Backtest on reserved dates**. Save the report and provenance recipe. The recipe shows both the direct source percentages and each original ancestor’s share per input and base score. **Save research chip** only unlocks if the same model beats all baselines after estimated costs without worse drawdown, with unused dates, a minimum of 100 positions (or your higher limit), and within your optional drawdown cap in all scenarios. The device records used dates; it cannot see exposure on another device. A practice pack tests the workflow, not performance.

The portable chip is research-only. It does not trade or activate itself. Quick and Family modes still work independently. No MT5 connection is required on the phone.

## Live Universes
Pipeline includes nine animated worlds, including Spiral Galaxy and the eight
Hero Vision theme names. The spheres are drawn locally with procedural
3D-surface lighting; no remote textures, tracking or graphics libraries.
Swipe the world picker on iPhone and tap Focus canvas for the full editor.
Reduced Motion stops background animation. Devices that expose browser
vibration get a short tap cue; iPhone uses visual cues instead.

## Start automatic backtesting before stepping away
1. Open MT5 on the existing **Deriv-Demo** account; don't enable live trading.
2. Open the Windows Quant Foundry app and choose **Deriv Research**.
3. Optional: import a compatible chip JSON in **Brain Chip Lab** before the run
   so the report can compare with it. Leave it out for a No chip baseline.
4. Open **Auto Lab · unattended test**, choose one symbol and timeframe
   (for a first check try **Boom 1000 Index → 5m**), and set max challengers to **3**.
5. Click **Start unattended run**. Leave Quant Foundry and MT5 open, plug the PC
   in and keep it awake. The display may turn off; the PC must not sleep.
6. Read **Auto Lab report** on return. No challenger qualified is a valid
   result. A passing candidate is saved separately; nothing is activated and
   no trades are placed.

The phone Hybrid Lab builds and replays hybrids offline. It does not launch
or control this Windows Auto Lab run.
