import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { expect } from "vitest";
import {
  ProtocolSchema,
  type Execution,
  type Preferences,
  type Protocol,
} from "../../../src/data/schemas.ts";
import referenceProtocolData from "../../../src/fixtures/reference-protocol.json";

export type PreferencesRow = Omit<Preferences, "key">;

export const TABLES = ["protocols", "executions", "preferences"] as const;

const SAVED_AT = "2026-12-22T10:00:00.000Z";

export function protocolRow(changes: Partial<Protocol> = {}): Protocol {
  return { ...ProtocolSchema.parse(referenceProtocolData), id: randomUUID(), ...changes };
}

export function executionRow(protocol: Protocol, changes: Partial<Execution> = {}): Execution {
  return {
    protocol_id: protocol.id,
    prepared_material_ids: [],
    done_step_ids: [],
    current_step_id: null,
    started_at: SAVED_AT,
    updated_at: SAVED_AT,
    timers: [],
    ...changes,
  };
}

export function preferencesRow(changes: Partial<PreferencesRow> = {}): PreferencesRow {
  return { gloves_mode: true, updated_at: SAVED_AT, ...changes };
}

// Saves one row of each kind for the signed-in user.
export async function saveSampleData(client: SupabaseClient) {
  const protocol = protocolRow();
  const execution = executionRow(protocol);
  const preferences = preferencesRow();

  expect((await client.from("protocols").insert(protocol)).error).toBeNull();
  expect((await client.from("executions").insert(execution)).error).toBeNull();
  expect((await client.from("preferences").insert(preferences)).error).toBeNull();

  return { protocol, execution, preferences };
}

const DATABASE_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|\+00:00)$/;

// The database writes UTC as "+00:00"; the app writes it as "Z".
export function withUtcDates<T extends object>(row: T): T {
  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => [
      key,
      typeof value === "string" && DATABASE_DATE.test(value)
        ? new Date(value).toISOString()
        : value,
    ]),
  ) as T;
}
