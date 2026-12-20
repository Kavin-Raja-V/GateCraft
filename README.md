# GateCraft

![GateCraft running in Brave](preview.png)

## Run locally

From this directory run `python -m http.server 8000 --bind 127.0.0.1` and open [localhost](http://127.0.0.1:8000/). For hosting, publish this directory as a static site over HTTPS. No packages or build step are required.

Add components above the board, drag to snap, click a Toggle to change it and connect an output on the right to an input on the left. Click wires to remove them. Select a node and press Delete to remove it. Play runs continuously, Step advances once and the slider adjusts ticks per second. Try the Half adder, SR latch and Oscillator presets. The timing diagram tracks up to four toggles, clocks or LEDs over 64 ticks.

## What happens over two ticks?

In the latch preset, let C and D be the upper and lower NORs. Starting with both outputs zero and the top Toggle high, `stepSimulation` copies node values into prev and builds inputs by destination ID and pin. Tick one writes C = NOR(1,0) = 0 and D = NOR(0,0) = 1 into next. Release the top Toggle. Tick two reads the previous pair and computes C = NOR(0,1) = 0 and D = NOR(0,0) = 1. The latch holds. LEDs read the prior tick too. Writing through during evaluation would let later gates see newer inputs, making feedback depend on node order. No recursive evaluation is needed.

## What gets deleted and how are IDs managed?

`deleteGate` remembers the board, removes every wire with the selected ID at either end, removes the node and clears pending wiring, selection, drag and traces. Three attached wires therefore remove three records. `draw` rebuilds SVG paths and pins and saves the board. Undo can restore the previous snapshot.

`snapshot` serializes nodes (id, type, x, y, v), wires (from, to, zero-based pin) and tick. Values are binary and coordinates use board units. `importBoard` validates bounds, types, unique IDs, references and single drivers, assigns fresh UUIDs and rewrites endpoints before restoring. `add` also creates a fresh UUID. Export and autosave use the same schema.
