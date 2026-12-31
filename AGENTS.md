# AGENTS.md — StyleGacha

StyleGacha is an **experimental AI visual-style gacha workbench** ("生图抽卡机器"). Its job is to turn opaque prompt guessing into orthogonal, testable visual axes that reliably move pixels across image models.

## Core Posture

- **Ruthless refactoring, zero legacy.** This is an active testbed. When a workflow, taxonomy, JSON schema, or UI flow proves wrong in real generation tests, replace it outright. Do not write migration shims, keep deprecated fields, or preserve `localStorage` compatibility.
- **Taxonomy is the product.** Every feature decision starts from classification quality: clean orthogonal axes, crisp visual boundaries, and zero semantic bleed between layers.
- **Empirical over poetic.** A card's prompt is a hypothesis, not prose. Prefer concrete, visually observable phrases proven to move pixels under fixed-seed XYZ tests over literary descriptions.
- **Respect the text-vs-reference boundary.** Text cards excel at exploring directions and broad visual axes; locking subtle micro-brushwork and edge softness of a specific artwork belongs to a Style Reference image (`ref_image_lead` mode). When a style reference image is mounted, suppress competing text style adjectives so they do not pull the model back to generic presets.

## Classification & Card Authoring Rules

Read `src/data/styleCards.json` and `src/data/contentCards.json` before changing schemas or cards; consult `../影响参数.md` only when revisiting original domain boundary notes.

1. **Strict orthogonality.** Each slot controls one visual variable:
   - Keep **Shading/Coloring** (how value transitions are painted) separate from **Lighting** (light direction, color temperature, and source).
   - Keep **Shape Language / Geometry** (silhouette & proportion) separate from **Detail Density** (micro-detail vs massed simplification).
   - Keep **Medium** (physical/rendering tool) separate from **Surface Texture** (top-layer grain/paper/print finish).
2. **Do not distort axes to fit every domain.** If a macro category (e.g., live-action photography) lacks a natural counterpart for a painting slot (e.g., lineart), give that category its own slot schema or hide irrelevant slots rather than stuffing awkward proxies into painting slots.
3. **Prevent parent-layer prior hijacking.** Layer 0 acts primarily as a compatibility filter / worldview chassis. Watch for high-prior tokens (`anime`, `picture-book`, `comic`) that silently force outlines or cartoon proportions and override Layer 2 choices.
4. **Positive-only visual phrasing (zero pink elephants).** Never define a style by naming what to omit (`no outlines`, `zero shading`, `omitted hair strands`, `without glow`) inside positive prompts — especially on `CFG=1` models, negated nouns leak into attention. State only what is visibly drawn (e.g., *"blended color-on-color edges"* instead of *"no black outlines"*). Route true exclusions to dedicated negative channels where supported.
5. **Tight, high-density wording.** Concise concrete phrases outperform verbose paragraphs, especially on distilled 4B–8B local models. Every phrase must earn its token budget.
6. **Bidirectional integrity.** Whenever editing card pools, verify: zero duplicate IDs, zero broken `conflicts` references, and every active category-slot pair has non-empty compatible cards.

## Multi-Model Dialect Awareness

Read `src/engine/compiler.ts` when changing prompt assembly or adding target engines. Treat prompt output as **dialect compilation**, not naive comma-joining:

| Model Dialect | Examples | Prompt Strategy | Negative / Exclusions |
| --- | --- | --- | --- |
| **Cloud Multimodal** | Nano Banana, GPT Image | Clear natural language, strong instruction following | Positive avoidance phrases (`no text`) work for guardrails; keep style purely positive |
| **Local Distilled (`CFG=1`)** | FLUX.2 Klein 4B, Z-Image Turbo | **Compact high-density positive phrases** (~60–90 words sweet spot); strict zero-negation | Negative box is ignored; never rely on negative prompt |
| **Local Base (`CFG>1`)** | FLUX Base, Qwen-Image | Natural language positive | Dedicated Negative Prompt channel works — emit exclusions here |
| **Tag-Based (`CFG>1`)** | Illustrious-XL, Anima | Ordered Booru tags (`booru_tags`) | Dedicated Negative Tag channel works — emit counter-tags here |

When refactoring card schemas, prefer storing structured fields per card (e.g., concise `core` phrase, `natural`, `booru`, optional `negative` counter-terms) so the compiler adapts cleanly per target model.

## Completion Criteria

- **Card pool changes**: validate JSON syntax, unique IDs, valid conflict links, non-empty category coverage, and audit all new positive prompts for negation leaks (`no `, `zero `, `without `, `omitted`).
- **Code / architecture changes**: `npm run build` passes with zero TypeScript or bundler errors; rebuild single-file output (`npm run build:single`) whenever user-facing functionality changes for sharing.
- **Prompt / taxonomy changes tested against real outputs**: inspect actual generated PNG metadata (`steps`, `cfg`, `seed`, `model`) before blaming wording — separate under-sampling or seed variance from prompt flaws.
