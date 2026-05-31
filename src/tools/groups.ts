import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { JumpCloudClient } from "../client.js";

export function registerGroupTools(server: McpServer, client: JumpCloudClient) {
  server.tool(
    "jc_groups_list_user",
    "List all user groups.",
    { limit: z.number().int().min(1).max(200).default(100), skip: z.number().int().min(0).default(0) },
    async ({ limit, skip }) => {
      const groups = await client.get<Record<string, unknown>[]>(`/api/v2/usergroups?limit=${limit}&skip=${skip}`);
      if (!groups.length) return { content: [{ type: "text" as const, text: "No user groups found." }] };
      const lines = groups.map((g) => `id: ${g.id}  name: ${g.name}`).join("\n");
      return { content: [{ type: "text" as const, text: lines }] };
    }
  );

  server.tool(
    "jc_groups_list_device",
    "List all device (system) groups.",
    { limit: z.number().int().min(1).max(200).default(100), skip: z.number().int().min(0).default(0) },
    async ({ limit, skip }) => {
      const groups = await client.get<Record<string, unknown>[]>(`/api/v2/systemgroups?limit=${limit}&skip=${skip}`);
      if (!groups.length) return { content: [{ type: "text" as const, text: "No device groups found." }] };
      const lines = groups.map((g) => `id: ${g.id}  name: ${g.name}`).join("\n");
      return { content: [{ type: "text" as const, text: lines }] };
    }
  );

  server.tool(
    "jc_groups_get_members",
    "List all members of a user group or device group.",
    {
      group_id: z.string(),
      type: z.enum(["user", "device"]).describe("Group type"),
      limit: z.number().int().min(1).max(200).default(100),
      skip: z.number().int().min(0).default(0),
    },
    async ({ group_id, type, limit, skip }) => {
      const path = type === "user"
        ? `/api/v2/usergroups/${group_id}/members?limit=${limit}&skip=${skip}`
        : `/api/v2/systemgroups/${group_id}/members?limit=${limit}&skip=${skip}`;
      const members = await client.get<{ to: { id: string; type: string } }[]>(path);
      if (!members.length) return { content: [{ type: "text" as const, text: "Group is empty." }] };
      const lines = members.map((m) => `${m.to.type}: ${m.to.id}`).join("\n");
      return { content: [{ type: "text" as const, text: `${members.length} member(s):\n${lines}` }] };
    }
  );

  server.tool(
    "jc_groups_get_user",
    "Get all groups a user belongs to.",
    { user_id: z.string() },
    async ({ user_id }) => {
      const data = await client.get<{ paths: { to: { id: string; type: string; attributes: { name?: string } } }[] }[]>(
        `/api/v2/users/${user_id}/memberof?targets=user_group`
      );
      if (!data.length) return { content: [{ type: "text" as const, text: "User is not a member of any groups." }] };
      const lines = data.map((d) => {
        const g = d.paths?.[0]?.to;
        return g ? `id: ${g.id}  name: ${g.attributes?.name ?? "unknown"}` : "";
      }).filter(Boolean).join("\n");
      return { content: [{ type: "text" as const, text: lines }] };
    }
  );

  server.tool(
    "jc_groups_add_user",
    "Add a user to a user group.",
    { group_id: z.string(), user_id: z.string() },
    async ({ group_id, user_id }) => {
      await client.post(`/api/v2/usergroups/${group_id}/members`, {
        id: user_id, type: "user", op: "add",
      });
      return { content: [{ type: "text" as const, text: `✅ User ${user_id} added to group ${group_id}.` }] };
    }
  );

  server.tool(
    "jc_groups_remove_user",
    "Remove a user from a user group.",
    { group_id: z.string(), user_id: z.string() },
    async ({ group_id, user_id }) => {
      await client.post(`/api/v2/usergroups/${group_id}/members`, {
        id: user_id, type: "user", op: "remove",
      });
      return { content: [{ type: "text" as const, text: `✅ User ${user_id} removed from group ${group_id}.` }] };
    }
  );

  server.tool(
    "jc_groups_add_device",
    "Add a device to a device group.",
    { group_id: z.string(), device_id: z.string() },
    async ({ group_id, device_id }) => {
      await client.post(`/api/v2/systemgroups/${group_id}/members`, {
        id: device_id, type: "system", op: "add",
      });
      return { content: [{ type: "text" as const, text: `✅ Device ${device_id} added to group ${group_id}.` }] };
    }
  );

  server.tool(
    "jc_groups_remove_device",
    "Remove a device from a device group.",
    { group_id: z.string(), device_id: z.string() },
    async ({ group_id, device_id }) => {
      await client.post(`/api/v2/systemgroups/${group_id}/members`, {
        id: device_id, type: "system", op: "remove",
      });
      return { content: [{ type: "text" as const, text: `✅ Device ${device_id} removed from group ${group_id}.` }] };
    }
  );
}
