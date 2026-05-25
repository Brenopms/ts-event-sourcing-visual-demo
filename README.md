# TS Event Sourcing Demo

A browser-based visual demo showcasing [**`@ts-event-sourcing/core`**](https://www.npmjs.com/package/@ts-event-sourcing/core) through a game-like warehouse inventory system. Create items, move them through warehouse zones via commands, replay history with a scrubbable timeline — all backed by event sourcing primitives running entirely in the browser.

**[Live demo](https://Brenopms.github.io/ts-event-sourcing-visual-demo/)** · **[Core library](https://www.npmjs.com/package/@ts-event-sourcing/core)**

## How it works

Every item is an **event stream** (`item-{SKU}`). Commands validate against the current state and append events. The aggregate reducer deterministically rebuilds state from the event history. A projection tracks the item's lifecycle across zones.

### Domain model

**5 warehouse zones** — items flow forward through Receiving → Storage → Picking → ShippingDock → Dispatched, with a return path from Picking back to Storage.

**7 events** — `ItemCreated`, `ItemReceived`, `ItemStored`, `ItemPicked`, `ItemShipped`, `ItemDispatched`, `ItemReturned`.

**5 active commands** — `Store`, `Pick`, `Ship`, `Dispatch`, `Return`. The UI shows available commands based on the item's current zone. Domain errors (e.g. shipping before picking) are communicated back to the UI.

See `src/domain/` for the full aggregate definition, projection, and type system.

### What you can do

- **Create items** via the sidebar
- **Move items** through zones using the command form
- **Watch items animate** across the warehouse map
- **Run pre-built scenarios** (Happy Path, Return, Error Demo, Bulk Activity)
- **Replay history** — scrub the timeline to see item position at any point in the past
- **Inspect events** — expand the event log to see every event with its payload and idempotency key
- **View projections** — the stats panel shows zone history, return count, and event count

### Core library features demonstrated

| Feature | Where to see it |
|---------|----------------|
| Exhaustive event matching | `AggregateDefinition.reduce()` via `matchEvent` — every event variant must be handled |
| Deterministic replay | Timeline scrubber rebuilds state at any version via `rebuildAggregate` |
| Idempotency | Every command uses `crypto.randomUUID()` as idempotency key — duplicate keys return `IdempotencyViolation` |
| Projections | `ItemLifecycle` projection tracks zone transitions, timestamps, return count |
| Domain errors | Commands return typed errors (`CannotShipBeforePicking`, `AlreadyDispatched`, etc.) |
| Immutable event log | All events are stored via `InMemoryEventStore` — clean slate on page refresh |

## Architecture

```
src/
├── domain/             # Pure business logic, zero React dependencies
│   ├── types.ts        # Zone, InventoryItem, events, commands, errors
│   ├── inventory-item.ts  # Aggregate + command handlers
│   ├── projection.ts   # ItemLifecycle projection
│   └── zone-transitions.ts  # Zone→command state machine
├── hooks/              # React state management
│   ├── useInventory.ts # Items, commands, event loading, stream data
│   ├── useReplay.ts    # Time-travel replay logic
│   └── useAnimation.ts # rAF-driven item animation
├── components/         # UI (React components)
├── render/             # Canvas 2D warehouse map + zone styles
├── lib/               # Shared utilities (event formatting)
├── store/             # InMemoryEventStore singleton
└── scenarios.ts       # Pre-built scenario definitions (data-driven)
```

**Dependency direction:** State hooks depend on domain. UI depends on state hooks and domain. Domain depends only on `@ts-event-sourcing/core`.

## Running locally

```bash
npm install
npm run dev          # Start dev server
npm run test         # Run 112 tests
npm run typecheck    # TypeScript check
npm run lint         # Biome lint
```

No backend, no database — everything runs in the browser via `InMemoryEventStore`. Page refresh gives a clean slate.
