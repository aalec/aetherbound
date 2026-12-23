# Core Game Design & Mechanics Spec (Working Title: *Aetherbound*)

A 2D open-world, 5v5 turn-based elemental RPG built for Mac and iPhone (HTML5 Canvas + ES Modules, zero dependencies).

---

## 1. Core Loop
1. **Explore** a seamless 2D open world (no tall-grass random encounters; visible enemy squads, gatherable material nodes, treasure chests, and regional bosses).
2. **Battle (5v5)** using Speed-based turn order, 2-Front / 3-Back formation positioning, shared Team Focus, and Elemental Reactions.
3. **Earn Action XP** based on what each character actually does in combat (damage, tanking/mitigation, effective healing/shields, tactical impact).
4. **Visit Town** to rest, buy gear/skill tomes/materials/town upgrades, and accept or turn in **Quests** (which unlock characters, progression milestones, and bosses).
5. **Rank Up Characters (Tier 1 → 5)** to evolve stats, visuals, passives, and unlock **permanent account-wide Global Bonuses** that reward rotating and mastering your entire roster.

---

## 2. Elements & Reactions

### 6 Elements (4 Core + 2 Special)
- **Core Weakness Cycle (`1.5×` Weak / `0.75×` Resist):** `Water → Fire → Wind → Earth → Water`
- **Aether (Neutral):** `1.0×` dealt and taken against every element. Reliable anchor anywhere.
- **Prism (Volatile):** `1.5×` dealt and taken against all 4 core elements and Prism; `1.0×` vs. Aether. High-risk, high-reward glass-cannon element.

### Prime & Reaction Combos
Elemental attacks can apply a **Prime** (`Soaked`, `Scorched`, `Gale`, `Earthed`). When a different element hits a Primed target, it consumes the Prime to trigger a reaction:

| Pair | Reaction | Effect |
|---|---|---|
| Fire + Wind | **Wildfire** | Spreads bonus damage & Burn across the target's entire row (Front or Back). |
| Water + Fire | **Steam Burst** | Bonus splash damage + Blinds target (`-30%` accuracy / `-20%` outgoing dmg for 2 turns). |
| Water + Earth | **Mire Bind** | Bonus damage + pushes target back on the Speed Turn Timeline. |
| Wind + Earth | **Sandstorm** | Bonus damage + shreds target Defense (`-25%` for 2 turns). |
| Fire + Earth | **Magma Crack** | Heavy single-target armor-piercing burst. |
| Water + Wind | **Frost Squall** | Bonus damage + slows target Speed (`-20%` for 2 turns). |
| Prism + Any Prime | **Prism Shatter** | Heavy detonation + refunds `+1 Team Focus`. |

---

## 3. 5v5 Combat Rules
- **Formation:** **2 Front + 3 Back** per side.
  - **Melee** skills can only target enemies in the Front Row (until all Front Row enemies are defeated).
  - **Ranged / Snipe** skills can target any enemy.
  - **Pierce** skills hit a Front target and splash to a Back unit behind them.
  - **Row / All AoE** skills target an entire row or all living foes.
- **Speed Turn Timeline:** Every unit fills a speed gauge (`0 → 100`) proportional to Speed. Next 7 turns are previewed at the top of the screen.
- **Shared Team Focus (`0–5`):** Basic skills cost `0` and generate `+1 Focus`. Tactical skills, heals, buffs, and AoEs spend `1–3 Focus`.
- **Boss Telegraphs & Interrupts:** Elite/Boss enemies occasionally charge a telegraphed heavy skill; hitting them with their elemental weakness (or triggering a Reaction on them) breaks the charge.

---

## 4. Freeform Builds (Option 2 — No Locked Roles)
Characters do **not** have hard role locks. Instead, identity comes from:
1. **Base Stat Shape & Growth** (HP, ATK, DEF, SPD).
2. **1 Unique Signature Passive** (scales with Tier 1 → 5).
3. **4 Customizable Active Skill Slots** (choose freely from natural level-up skills + bought/found **Skill Tomes**).
4. **3 Equipment Slots** (Weapon, Armor, Accessory) purchased in Town or looted in the world.

---

## 5. Action-Based XP
Every character earns XP strictly from their active contribution in battle:
- **Damage Dealt:** Scales with damage dealt (`+25%` bonus on Weakness or Reaction hits).
- **Damage Taken & Mitigated:** Counts HP lost **plus** damage reduced by Defense/Shields so durable frontliners level cleanly.
- **Effective Healing & Shielding:** Only actual missing HP healed and shields applied/absorbed count (prevents overheal spam).
- **Tactical Impact:** Applying Primes, detonating Reactions, buffing allies, debuffing/slowing/interrupting enemies.
- **Anti-Stall Guardrail:** Total Action XP available per battle decays smoothly past turn 10 and caps per enemy power rating so stalling weak enemies never beats progressing.

---

## 6. Tiers 1–5 & Permanent Global Bonuses
- **Full Cast Target:** 36 characters (`8` per core element + `2` Aether + `2` Prism). Prototype ships with **12 playable characters** across all 6 elements (expandable purely via `src/data/characters.js`).
- **Progression Curve:**
  - **Tier 1:** Starting form (Lv 1+).
  - **Tier 2:** Early/Mid Rank-Up (Lv 5 + Materials) — Global Bonus rank 1.
  - **Tier 3:** **Story Climax Target** (Lv 10 + Materials) — Global Bonus rank 2.
  - **Tier 4:** Late Game (Lv 16 + Rare Materials) — Global Bonus rank 3.
  - **Tier 5:** True Mastery / Endgame Dedication (Lv 24 + Apex Materials) — Global Bonus rank 4.
- Every character's Global Bonus applies permanently to your whole account (combat stats, reaction power, shield strength, healing, XP/gold gain, movement speed, shop discounts, etc.), rewarding players for rotating and developing their whole roster.

---

## 7. Open World, Towns & Quests
- **Open 2D World:** Connected biomes radiating from **Hearthhaven Town** (Meadows, River Basin, Ember Flats, Gale Ridge, Crag Quarry, Sunken Prism Ruins).
- **Party-Agnostic Movement:** Any 5 characters can explore anywhere; Global Bonuses and Town Upgrades enhance speed, drops, and shop stock.
- **Town Hub:** Inn (rest/respawn), Market (Gear, Skill Tomes, Materials), Town Upgrades, and Quest Board.
- **Quests:** Unlock additional characters, reward Tomes & Materials, guide the player from Tier 1 → Tier 3 Story Boss, and offer Tier 4–5 endgame challenges.
