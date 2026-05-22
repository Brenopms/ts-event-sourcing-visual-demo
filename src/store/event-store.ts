import { InMemoryEventStore } from "@ts-event-sourcing/core";
import type { InventoryItemEvent } from "../domain/types";

export const store = new InMemoryEventStore<InventoryItemEvent>();
