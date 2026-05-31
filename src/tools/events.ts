import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { JumpCloudClient } from "../client.js";

export function registerEventTools(server: McpServer, client: JumpCloudClient) {
  server.tool(
    "jc_events_get",
    "Query audit events. Filter by service, user, or date range.",
    {
      service: z.enum(["all", "directory", "ldap", "mdm", "password_manager", "radius", "sso", "systems"]).default("all"),
      limit: z.number().int().min(1).max(100).default(25),
      start_date: z.string().optional().describe("ISO 8601 date — e.g. 2026-05-01"),
      end_date: z.string().optional().describe("ISO 8601 date — e.g. 2026-05-31"),
      user_id: z.string().optional().describe("Filter to a specific user ID"),
    },
    async ({ service, limit, start_date, end_date, user_id }) => {
      const params = new URLSearchParams({ service, limit: String(limit) });
      if (start_date) params.set("start_date", start_date);
      if (end_date) params.set("end_date", end_date);
      if (user_id) params.set("userId", user_id);
      const data = await client.get<{ events: Record<string, unknown>[] }>(`/api/events?${params}`);
      const events = data.events ?? [];
      if (!events.length) return { content: [{ type: "text" as const, text: "No events found." }] };
      const lines = events.map((e) =>
        `[${e.timestamp}] ${e.service} · ${e.type} · user: ${e.userId ?? "n/a"} · ip: ${e.ipAddr ?? "n/a"}`
      ).join("\n");
      return { content: [{ type: "text" as const, text: `${events.length} event(s):\n\n${lines}` }] };
    }
  );

  server.tool(
    "jc_events_get_user",
    "Get recent audit events for a specific user — logins, MFA changes, app access.",
    {
      user_id: z.string(),
      limit: z.number().int().min(1).max(100).default(25),
      start_date: z.string().optional().describe("ISO 8601 date"),
    },
    async ({ user_id, limit, start_date }) => {
      const params = new URLSearchParams({ service: "all", limit: String(limit), userId: user_id });
      if (start_date) params.set("start_date", start_date);
      const data = await client.get<{ events: Record<string, unknown>[] }>(`/api/events?${params}`);
      const events = data.events ?? [];
      if (!events.length) return { content: [{ type: "text" as const, text: "No events for this user." }] };
      const lines = events.map((e) =>
        `[${e.timestamp}] ${e.service} · ${e.type} · ip: ${e.ipAddr ?? "n/a"}`
      ).join("\n");
      return { content: [{ type: "text" as const, text: `${events.length} event(s) for user ${user_id}:\n\n${lines}` }] };
    }
  );
}
