import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { JumpCloudClient } from "../client.js";

const fmt = (s: Record<string, unknown>) =>
  `id: ${s.id}\nhostname: ${s.hostname}\ndisplay_name: ${s.displayName ?? s.hostname}\nos: ${s.os} ${s.version}\nserial: ${s.serialNumber ?? "n/a"}\nagent_version: ${s.agentVersion}\nactive: ${s.active}\nlast_contact: ${s.lastContact}`;

export function registerDeviceTools(server: McpServer, client: JumpCloudClient) {
  server.tool(
    "jc_devices_list",
    "List managed devices. Filter by hostname or OS. Returns id, hostname, OS, serial, last contact.",
    {
      search: z.string().optional().describe("Substring match on hostname or display name"),
      os: z.string().optional().describe("Filter by OS (e.g. 'Mac OS X', 'Windows')"),
      limit: z.number().int().min(1).max(200).default(50),
      skip: z.number().int().min(0).default(0),
    },
    async ({ search, os, limit, skip }) => {
      const params = new URLSearchParams({ limit: String(limit), skip: String(skip) });
      if (search) { params.set("search[fields]", "hostname,displayName"); params.set("search[searchTerm]", search); }
      if (os) params.set("filter", `os:eq:${os}`);
      const data = await client.get<{ results: Record<string, unknown>[]; totalCount: number }>(`/api/systems?${params}`);
      const systems = data.results ?? [];
      if (!systems.length) return { content: [{ type: "text" as const, text: "No devices found." }] };
      const lines = systems.map(fmt).join("\n\n---\n\n");
      return { content: [{ type: "text" as const, text: `${data.totalCount} total · showing ${systems.length}\n\n${lines}` }] };
    }
  );

  server.tool(
    "jc_devices_get",
    "Get full details for a device by system ID.",
    { id: z.string().describe("System ID") },
    async ({ id }) => {
      const s = await client.get<Record<string, unknown>>(`/api/systems/${id}`);
      return { content: [{ type: "text" as const, text: JSON.stringify(s, null, 2) }] };
    }
  );

  server.tool(
    "jc_devices_update",
    "Update device attributes such as display name or tags.",
    {
      id: z.string().describe("System ID"),
      fields: z.record(z.unknown()).describe("Fields to update, e.g. { displayName }"),
    },
    async ({ id, fields }) => {
      const s = await client.put<Record<string, unknown>>(`/api/systems/${id}`, fields);
      return { content: [{ type: "text" as const, text: `✅ Device updated.\n\n${fmt(s)}` }] };
    }
  );

  server.tool(
    "jc_devices_lock",
    "Remotely lock a managed device.",
    { id: z.string().describe("System ID") },
    async ({ id }) => {
      await client.post(`/api/systems/${id}/command/builtin/lock`);
      return { content: [{ type: "text" as const, text: `✅ Lock command sent to device ${id}.` }] };
    }
  );

  server.tool(
    "jc_devices_restart",
    "Send a restart command to a managed device.",
    { id: z.string().describe("System ID") },
    async ({ id }) => {
      await client.post(`/api/systems/${id}/command/builtin/restart`);
      return { content: [{ type: "text" as const, text: `✅ Restart command sent to device ${id}.` }] };
    }
  );

  server.tool(
    "jc_devices_shutdown",
    "Send a shutdown command to a managed device.",
    { id: z.string().describe("System ID") },
    async ({ id }) => {
      await client.post(`/api/systems/${id}/command/builtin/shutdown`);
      return { content: [{ type: "text" as const, text: `✅ Shutdown command sent to device ${id}.` }] };
    }
  );

  server.tool(
    "jc_devices_erase",
    "⚠️ DESTRUCTIVE — remote wipe a device. All data erased on next check-in. Irreversible.",
    { id: z.string().describe("System ID to erase") },
    async ({ id }) => {
      await client.post(`/api/systems/${id}/command/builtin/erase`);
      return { content: [{ type: "text" as const, text: `✅ Erase command sent to device ${id}. Device will wipe on next check-in.` }] };
    }
  );

  server.tool(
    "jc_devices_get_users",
    "List users bound to a specific device.",
    { id: z.string().describe("System ID") },
    async ({ id }) => {
      const data = await client.get<{ results: Record<string, unknown>[] }>(`/api/systems/${id}/users`);
      const users = data.results ?? [];
      if (!users.length) return { content: [{ type: "text" as const, text: "No users bound to this device." }] };
      const lines = users.map((u) => `${u.username} (${u.id})`).join("\n");
      return { content: [{ type: "text" as const, text: lines }] };
    }
  );
}
