# PRD: ts-event-sourcing Visual Demo

## 1. Executive Summary

A browser-based, single-page demo application that showcases **`@ts-event-sourcing/core`** in action through a game-like warehouse inventory visualization. Users create inventory items, move them through warehouse zones via commands, and replay the entire event history with a scrubbable timeline — demonstrating the core library's event sourcing primitives (exhaustive event matching, deterministic replay, projections, idempotency, explicit lifecycle) in an immediately understandable visual context.

The demo uses the library's built-in `InMemoryEventStore` — no backend, no database, no snapshots package. Everything runs in the browser.

---

## 2. Target Audience

- Engineers evaluating `@ts-event-sourcing/core` for their projects
- Conference talks / meetup demos (presentation-friendly flow)
- Anyone wanting to understand event sourcing concepts visually

---

## 3. Domain Model

### 3.1 Aggregate: `InventoryItem`

One event stream per item/SKU. Each item moves through a 5-zone warehouse lifecycle with a return path.

### 3.2 Zones

| # | Zone | Description |
|---|------|-------------|
| 1 | `Receiving` | Inbound items arrive at the dock |
| 2 | `Storage` | Items stored in warehouse shelves |
| 3 | `Picking` | Items picked for orders |
| 4 | `ShippingDock` | Items packed and staged for dispatch |
| 5 | `Dispatched` | Items have left the warehouse |

**Return path:** Items can be returned from `Picking` back to `Storage` (e.g., damaged, overstock).

### 3.3 State

```ts
type Zone = "Receiving" | "Storage" | "Picking" | "ShippingDock" | "Dispatched";
type ItemStatus = "Available" | "Damaged" | "Dispatched";

type InventoryItemState = {
  sku: string;
  quantity: number;
  zone: Zone;
  status: ItemStatus;
};
```

### 3.4 Events (7 events)

```ts
type InventoryItemEvent =
  | { type: "ItemCreated"; sku: string; quantity: number }
  | { type: "ItemReceived"; sku: string; quantity: number }
  | { type: "ItemStored"; sku: string; zone: "Storage" }
  | { type: "ItemPicked"; sku: string }
  | { type: "ItemShipped"; sku: string }
  | { type: "ItemDispatched"; sku: string }
  | { type: "ItemReturned"; sku: string; reason: string };
```

Shipping is two-step: `ItemShipped` moves the item from Picking to ShippingDock. `ItemDispatched` moves it from ShippingDock to Dispatched (final).

### 3.5 Commands (7 commands)

```ts
type CreateItemCommand     = { sku: string; quantity: number };
type ReceiveItemCommand    = { quantity: number };
type StoreItemCommand      = {};
type PickItemCommand       = {};
type ShipItemCommand       = {};
type DispatchItemCommand   = {};
type ReturnItemCommand     = { reason: string };
```

The active user flow uses 5 commands: **Create → Store → Pick → Ship → Dispatch**. `ReceiveItemCommand` exists in the type system but is not exposed in the UI — items start received on creation.

### 3.6 Domain Errors

```ts
type InventoryError =
  | { type: "AlreadyDispatched" }
  | { type: "AlreadyShipped" }
  | { type: "CannotShipBeforePicking" }
  | { type: "CannotPickFromWrongZone"; currentZone: Zone }
  | { type: "CannotReturnFromWrongZone"; currentZone: Zone }
  | { type: "ItemNotFound" };
```

### 3.7 Projection: `ItemLifecycle`

```ts
type ZoneEntry = { zone: Zone; enteredAt: number; duration?: number };

type ItemLifecycle = {
  sku: string;
  currentZone: Zone;
  zoneHistory: ZoneEntry[];
  returnCount: number;
  totalTime: number;
};
```

---

## 4. Architecture

### 4.1 Technology Stack

| Layer | Choice |
|-------|--------|
| Framework | React 18+ with TypeScript |
| Bundler | Vite |
| Styling | Tailwind CSS |
| Canvas rendering | Raw `<canvas>` 2D API via `requestAnimationFrame` |
| Event store | `InMemoryEventStore<InventoryItemEvent>` (module singleton) |
| Core library | `@ts-event-sourcing/core@1.0.1` (npm dependency) |

### 4.2 Pure Frontend — No Backend

- `InMemoryEventStore` holds all events in memory
- Events are lost on page refresh (desirable — clean slate per visitor)
- No server, no database, no snapshots
- `streamId = "item-{SKU}"`
- `idempotencyKey = crypto.randomUUID()` per command invocation

### 4.3 Module-Level Event Store

```ts
// src/store/event-store.ts
import { InMemoryEventStore } from "@ts-event-sourcing/core";
import type { InventoryItemEvent } from "../domain/types";

export const store = new InMemoryEventStore<InventoryItemEvent>();
```

---

## 5. Screen Layout — Game HUD

Full-screen top-down warehouse map with floating semi-transparent panels.

```
┌──────────────────────────────────────────────────────────┐
│                    Warehouse Map (Canvas)                   │
│                                                          │
│   ┌──────────┐                          ┌────────────┐  │
│   │ Item     │                          │  Stats     │  │
│   │ List     │                          │  Panel     │  │
│   │          │                          │            │  │
│   │ + New    │                          └────────────┘  │
│   └──────────┘                                          │
│                                                          │
│   ┌──────────────────────────────────────────────────┐  │
│   │  ▶ [Scenario: Happy Path] [Return] [Error] [Bulk]│  │
│   └──────────────────────────────────────────────────┘  │
│                                                          │
│   ┌──────────────────────────────────────────────────┐  │
│   │  ◀◀  ◀  ⏺  ▶  ▶▶    ═══════●═════════  v=4/15 │  │
│   ├──────────────────────────────────────────────────┤  │
│   │  Event Log (collapsible)                          │  │
│   │  #1 ItemCreated  SKU=ABC  v=1                     │  │
│   │  #2 ItemReceived qty=5   v=2                     │  │
│   │  #3 ItemStored   zone=S  v=3                     │  │
│   └──────────────────────────────────────────────────┘  │
│                                                          │
│   ┌──────────────────┐                                  │
│   │  Command Form    │                                  │
│   │  SKU: [ABC   ]   │                                  │
│   │  Cmd: [Pick ▼  ] │                                  │
│   │        [Execute] │                                  │
│   └──────────────────┘                                  │
└──────────────────────────────────────────────────────────┘
```

### 5.1 Floating Panels

All panels use `backdrop-blur bg-black/70 border border-slate-700 rounded-lg` with Tailwind.

| Panel | Position | Persistent? | Content |
|-------|----------|-------------|---------|
| Item List | Top-left | Yes | Scrollable list of all items with zone badges. "+ New Item" button at top. |
| Stats Panel | Top-right | Yes (when item selected) | Lifecycle projection: zone history, return count, time in each zone. |
| Scenario Buttons | Bottom-center, above timeline | Yes | 4 pre-built scenario buttons. |
| Command Form | Bottom-left to bottom-center | Appears when item selected | SKU display, command dropdown, reason field (for Return), Execute button, error display area. |
| Event Log | Bottom, above timeline | Collapsible via toggle | Scrollable list of events for selected item. Columns: #, Event Type, Payload summary, Version, Stream ID, Idempotency Key. Clickable rows jump timeline. |
| Timeline Bar | Bottom edge | Yes | Play/pause, step prev/next, version counter, scrubber slider. |

---

## 6. Visualization — Top-Down Warehouse Map

### 6.1 Map Layout

A floor plan rendered on `<canvas>` with:
- 5 zone rooms (colored rectangles with labels)
- Grid floor tiles
- Doors between connected zones
- Dashed hallway paths with directional arrows
- Orange dashed return path from Picking back to Storage
- Items as small colored rectangles (labeled with SKU) at their current zone position

### 6.2 Zone Positions (relative to canvas)

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│  Receiving   │ ──▶ │   Storage    │     │  Dispatched  │
│   (blue)     │     │   (green)    │     │   (purple)   │
└──────────────┘     └──────┬───────┘     └──────────────┘
                            │                      ▲
                            ▼                      │
                     ┌──────────────┐     ┌──────────────┐
                     │   Picking    │ ──▶ │ ShippingDock │
                     │   (yellow)   │     │   (red)      │
                     └──────────────┘     └──────────────┘
                            │
                            │ (orange return path up to Storage)
                            └─────────────────────────▶
```

### 6.3 Animation

- `requestAnimationFrame` loop reads React state via refs
- Items smooth-slide along hallway paths between zones
- Pulse effect on items in transit (glow, size oscillation)
- Item labels (SKU + quantity) float above/below the item rectangle

### 6.4 Replay Rendering

When the timeline is scrubbed to version N:
- The loop rebuilds `InventoryItem` state at version N using the aggregate reducer
- Items render at their position as of version N
- Items not yet created at version N are hidden
- Dispatched items fade out

---

## 7. Interaction Flows

### 7.1 Creating an Item

1. User clicks "+ New Item" in the item list panel
2. Dialog appears: SKU field + Quantity field
3. User clicks "Create"
4. `createAggregate({ store, streamId: "item-{SKU}", events: [], idempotencyKey })` fires
5. `createItem.execute({ store, streamId, command: { sku, quantity }, idempotencyKey })` fires
6. Item appears in the item list (zone: Receiving, status: Available)
7. Item rectangle appears on the map in the Receiving zone
8. Both operations appear in the event log
9. On error (e.g., SKU already exists → `AggregateAlreadyExists`): error shown in form

### 7.2 Moving an Item

1. User selects an item from the item list
2. Command form appears showing the SKU
3. Command dropdown shows available commands based on current zone:
   - Receiving → [Store]
   - Storage → [Pick, Return]
   - Picking → [Ship, Return]
   - ShippingDock → [Dispatch]
   - Dispatched → (no commands)
4. If "Return" is selected, a reason text field appears
5. User clicks "Execute"
6. Command fires with a new `idempotencyKey`
7. On success: item animates to new zone, event appears in log, stats update
8. On domain error (e.g., wrong zone): error message shown in the form (red pill)

### 7.3 Scenario Buttons

Four pre-built buttons that fire commands with 400ms delays between them:

| Button | Stream | Commands |
|--------|--------|----------|
| **Happy Path** | New item | Create → Store → Pick → Ship → Dispatch (full lifecycle) |
| **Return Scenario** | New item | Create → Store → Pick → Return(damaged) → Store → Pick → Ship → Dispatch |
| **Error Demo** | New item | Create → Store → Pick → Ship → Dispatch (fails on dispatch — already dispatched) → completes |
| **Bulk Activity** | 3 new items | All 3 created simultaneously, then progressed at staggered speeds |

During scenario playback:
- A progress indicator shows which step is running
- The scenario buttons area shows a "Running..." label
- Manual commands are locked until the scenario completes
- All generated events appear in the event log

### 7.4 Timeline Replay

1. User selects an item
2. Timeline bar shows full event count for that item's stream
3. Scrubber defaults to latest version (current state)
4. Actions:
   - **Drag scrubber** → map instantly re-renders to that version
   - **◀◀ / ▶▶** → jump to start/end
   - **◀ / ▶** → step one event back/forward (event log highlights the current event)
   - **⏺** → play/pause auto-advance (1 event per second)
5. During replay, the map shows item position at that point in history
6. Other items (not selected) remain frozen at their current position
7. Event log scrolls to and highlights the current version

### 7.5 Event Log Interaction

- Click any event row → timeline jumps to that version, map re-renders
- Shows: event #, type, payload summary, version, stream ID, idempotency key
- Current version row is highlighted
- "Resend" button on the last event re-submits with the same idempotency key → returns `IdempotencyViolation` (educational demo of idempotency)

---

## 8. Error Handling Display

### 8.1 Core Errors

| Error | Display |
|-------|---------|
| `StreamNotFound` | "Stream not found. Create the item first." |
| `AggregateAlreadyExists` | "Item {SKU} already exists." |
| `ConcurrencyConflict` | "Conflict. Please retry." (rare in single-user demo) |
| `IdempotencyViolation` | "Idempotent: command already executed" (shown as info, not error) |

### 8.2 Domain Errors

| Error | Display |
|-------|---------|
| `AlreadyDispatched` | "Item has already been dispatched." |
| `AlreadyShipped` | "Item is already at the shipping dock." |
| `CannotShipBeforePicking` | "Item must be picked before shipping." |
| `CannotPickFromWrongZone` | "Item is in {currentZone}, not Picking." |
| `CannotReturnFromWrongZone` | "Item is in {currentZone}. Can only return from Picking." |

Errors appear as a red/yellow pill below the command form, auto-dismiss after 5 seconds.

---

## 9. File Structure

```
ts-event-sourcing-visual-demo/
├── index.html
├── package.json                  # @ts-event-sourcing/core@1.0.1, react, vite, tailwindcss
├── vite.config.ts
├── tailwind.config.js
├── tsconfig.json
├── src/
│   ├── main.tsx                  # ReactDOM.createRoot entry
│   ├── App.tsx                   # Layout: canvas bg + floating HUD panels
│   ├── domain/
│   │   ├── inventory-item.ts     # AggregateDefinition, CommandHandlers, defineCommand bindings
│   │   ├── projection.ts         # ItemLifecycle Projection
│   │   └── types.ts              # Zones, ItemStatus, events, commands, errors
│   ├── store/
│   │   └── event-store.ts        # Module-level InMemoryEventStore Singleton
│   ├── components/
│   │   ├── WarehouseCanvas.tsx   # Canvas element + rAF render loop
│   │   ├── ItemSidebar.tsx       # Floating item list + "New Item" button
│   │   ├── CommandForm.tsx       # Floating command form with dropdown
│   │   ├── TimelineBar.tsx       # Bottom timeline slider + stepper + play
│   │   ├── EventLog.tsx          # Collapsible event log panel
│   │   ├── StatsPanel.tsx        # Projection stats for selected item
│   │   └── ScenarioButtons.tsx   # Pre-built scenario buttons
│   └── render/
│       └── warehouse-renderer.ts # Pure Canvas 2D drawing functions (zones, paths, items, animations)
```

---

## 10. Scenario Button Scripts (Detailed)

### Happy Path
```
streamId = "item-happy-{uuid}"
1. createAggregate(streamId) → delay 100ms
2. createItem.execute({ sku: "HAPPY-01", quantity: 5 }) → delay 400ms
3. storeItem.execute({}) → delay 400ms
4. pickItem.execute({}) → delay 400ms
5. shipItem.execute({}) → delay 400ms       // → ShippingDock
6. dispatchItem.execute({}) → delay 400ms   // → Dispatched
```

### Return Scenario
```
streamId = "item-return-{uuid}"
1. createAggregate(streamId) → delay 100ms
2. createItem.execute({ sku: "RET-01", quantity: 10 }) → delay 400ms
3. storeItem.execute({}) → delay 400ms
4. pickItem.execute({}) → delay 400ms
5. returnItem.execute({ reason: "Damaged in transit" }) → delay 600ms
6. storeItem.execute({}) → delay 400ms
7. pickItem.execute({}) → delay 400ms
8. shipItem.execute({}) → delay 400ms       // → ShippingDock
9. dispatchItem.execute({}) → delay 400ms   // → Dispatched
```

### Error Demo
```
streamId = "item-error-{uuid}"
1. createAggregate(streamId) → delay 100ms
2. createItem.execute({ sku: "ERR-01", quantity: 3 }) → delay 400ms
3. shipItem.execute({}) → ERROR: "CannotShipBeforePicking" → delay 1000ms (show error)
4. storeItem.execute({}) → delay 400ms
5. pickItem.execute({}) → delay 400ms
6. shipItem.execute({}) → delay 400ms       // → ShippingDock
7. dispatchItem.execute({}) → delay 400ms   // → Dispatched
```

### Bulk Activity
```
3 streams simultaneously:
- streamId = "item-bulk-A-{uuid}", sku: "BULK-A"
- streamId = "item-bulk-B-{uuid}", sku: "BULK-B"
- streamId = "item-bulk-C-{uuid}", sku: "BULK-C"

All 3: createAggregate + createItem.execute (parallel)
Then staggered:
  A: store → pick → ship → dispatch       (fast)
  B: store → pick → ship                   (medium)
  C: store → pick                           (slow)
```

---

## 11. Out of Scope

- Backend or database persistence
- `@ts-event-sourcing/snapshots` package (demo stream sizes stay small)
- Multi-user / multi-tab support
- Cross-stream projections (subscription layer)
- Responsive / mobile layout (desktop-only demo)
- Browser history / routing (single page, no React Router)
- Automated testing (demo, not a production app)

---

## 12. Success Criteria

1. A visitor can create an item, move it through all 5 zones via the form, and see it animate on the map
2. A visitor can click a scenario button and watch the full lifecycle play out automatically
3. A visitor can select any item, drag the timeline scrubber, and see the item's position at any point in history
4. The event log shows all events with stream ID and idempotency key, and clicking an event jumps the timeline
5. Domain errors are displayed clearly when commands are rejected (wrong zone, already dispatched)
6. The "Error Demo" scenario visibly shows a domain error and continues
7. The stats panel shows the `ItemLifecycle` projection updating correctly during replay
8. The app loads in under 2 seconds (no backend, ~200 KB bundle)
9. Page refresh gives a clean slate — no stale state

---

## 13. Future Possibilities (Not Committed)

- `localStorage` persistence so events survive refresh
- Drag-and-drop items between zones on the map
- Event export (download the event log as JSON)
- Configurable snapshot demonstration (toggle to show speed difference)
- Color themes (light mode, high contrast)
- Keyboard shortcuts for all actions
- Multiple warehouse layouts
