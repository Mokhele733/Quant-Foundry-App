# Quant Foundry Mobile — Hybrid Lab pipeline

## Update your existing GitHub Pages site
1. Unzip this archive.
2. Upload its **contents** to the same publishing folder in your existing `Quant-Foundry-App` repo. Replace matching app files and include the new `pipeline.js`, `pipeline.css`, and `.nojekyll`. Do not nest the extracted directory inside the publishing folder.
3. Keep your current Pages settings. After GitHub Pages finishes deploying, reopen the same URL online and refresh. If an installed Home Screen app still shows the old version, close it and reopen it online. Wait for **Offline ready** before going offline.
4. Do not put your market data, chip packs, or secrets in the public repo. The app reads packs locally.

## Build one custom hybrid
1. Import an iPhone pack (it already includes the replay history). Choose two compatible SMC parents. Individual imports are still supported.
2. Select **Pipeline · custom hybrid**. Drag the nodes by their titles. Drag from an output socket to an input on a PC, or tap the output then the input on an iPhone.
3. Wire both parent **Chip** outputs to the two **Feature mix** inputs.
4. Wire **Feature mix → Setup filter (Mix)** and **Replay history → Setup filter (Data)**. Finish with **Setup filter → Hybrid output**.
5. Open **Fine-tune the mix**. Choose whether each feature's contribution comes from a blend, mix input A, or mix input B. Here A and B refer to the positions you wired into Feature mix. The share slider also controls the default base score blend. This combines learned coefficients on the same scale; it does not plug in backtest outcome statistics or splice individual winning trades.
6. Click **Build & preview hybrid**. Compare with both parents and No chip on earlier dates. Optionally save the recipe JSON as a record of the mix and source IDs. A recipe is not an installable chip.
7. If the reserved dates truly haven't been used for training, tuning or selection, confirm that and click **Backtest on reserved dates**. Save the report. **Save research chip** only unlocks if the same model beats all baselines after estimated costs without worse drawdown, with sufficient positions and unused dates. The device records used dates; it cannot see exposure on another device. A practice pack tests the workflow, not performance.

The portable chip is research-only. It does not trade or activate itself. Quick and Family modes still work independently. No MT5 connection is required on the phone.
