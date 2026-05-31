import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { JumpCloudClient } from "../client.js";

const fmt = (u: Record<string, unknown>) =>
  `id: ${u.id}\nname: ${u.firstname} ${u.lastname}\nemail: ${u.email}\nusername: ${u.username}\nstate: ${u.state}\nmfa_enabled: ${(u.mfa as Record<string, unknown>)?.configured ?? false}\nmanager: ${u.manager ?? "none"}`;

export function registerUserTools(server: McpServer, client: JumpCloudClient) {
  server.tool(
    "jc_users_list",
    "List users. Filter by name, email, or username. Returns id, name, email, state, MFA status.",
    {
      search: z.string().optional().describe("Substring match on name, email, or username"),
      limit: z.number().int().min(1).max(200).default(50).describe("Max results"),
      skip: z.number().int().min(0).default(0).describe("Pagination offset"),
    },
    async ({ search, limit, skip }) => {
      const params = new URLSearchParams({ limit: String(limit), skip: String(skip) });
      if (search) params.set("search[fields]", "email,firstname,lastname,username");
      if (search) params.set("search[searchTerm]", search);
      const data = await client.get<{ results: Record<string, unknown>[]; totalCount: number }>(
        `/api/systemusers?${params}`
      );
      const users = data.results ?? [];
      if (!users.length) return { content: [{ type: "text" as const, text: "No users found." }] };
      const lines = users.map(fmt).join("\n\n---\n\n");
      return { content: [{ type: "text" as const, text: `${data.totalCount} total · showing ${users.length}\n\n${lines}` }] };
    }
  );

  server.tool(
    "jc_users_get",
    "Get full details for a user by ID or email address.",
    { id_or_email: z.string().describe("User ID or email address") },
    async ({ id_or_email }) => {
      let user: Record<string, unknown>;
      if (id_or_email.includes("@")) {
        const data = await client.get<{ results: Record<string, unknown>[] }>(
          `/api/systemusers?filter=email:eq:${encodeURIComponent(id_or_email)}`
        );
        if (!data.results?.length) throw new Error(`No user found with email ${id_or_email}`);
        user = data.results[0];
      } else {
        user = await client.get<Record<string, unknown>>(`/api/systemusers/${id_or_email}`);
      }
      return { content: [{ type: "text" as const, text: JSON.stringify(user, null, 2) }] };
    }
  );

  server.tool(
    "jc_users_create",
    "Create a new user account. Omit password to send an activation email instead.",
    {
      email: z.string().email(),
      username: z.string(),
      firstname: z.string(),
      lastname: z.string(),
      password: z.string().optional().describe("Initial password — omit to send activation email"),
      manager: z.string().optional().describe("Manager user ID"),
    },
    async (args) => {
      const user = await client.post<Record<string, unknown>>("/api/systemusers", args);
      return { content: [{ type: "text" as const, text: `✅ User created.\n\n${fmt(user)}` }] };
    }
  );

  server.tool(
    "jc_users_update",
    "Update attributes on a user — name, email, manager, custom attributes, etc.",
    {
      id: z.string().describe("User ID"),
      fields: z.record(z.unknown()).describe("Fields to update, e.g. { firstname, lastname, email, manager }"),
    },
    async ({ id, fields }) => {
      const user = await client.put<Record<string, unknown>>(`/api/systemusers/${id}`, fields);
      return { content: [{ type: "text" as const, text: `✅ User updated.\n\n${fmt(user)}` }] };
    }
  );

  server.tool(
    "jc_users_suspend",
    "Suspend a user — revokes all sessions and blocks login. Account is preserved.",
    { id: z.string().describe("User ID") },
    async ({ id }) => {
      await client.post(`/api/systemusers/${id}/suspend`);
      return { content: [{ type: "text" as const, text: `✅ User ${id} suspended. Sessions revoked.` }] };
    }
  );

  server.tool(
    "jc_users_reactivate",
    "Reactivate a suspended user account.",
    { id: z.string().describe("User ID") },
    async ({ id }) => {
      await client.post(`/api/systemusers/${id}/reactivate`);
      return { content: [{ type: "text" as const, text: `✅ User ${id} reactivated.` }] };
    }
  );

  server.tool(
    "jc_users_unlock",
    "Unlock an account locked after too many failed login attempts.",
    { id: z.string().describe("User ID") },
    async ({ id }) => {
      await client.post(`/api/systemusers/${id}/unlock`);
      return { content: [{ type: "text" as const, text: `✅ User ${id} unlocked.` }] };
    }
  );

  server.tool(
    "jc_users_reset_mfa",
    "Reset MFA enrollment. User re-enrolls on next login after the grace period.",
    {
      id: z.string().describe("User ID"),
      exclusion_days: z.number().int().min(0).max(30).default(1).describe("Grace period in days before MFA is required again"),
    },
    async ({ id, exclusion_days }) => {
      await client.post(`/api/systemusers/${id}/resetmfa`, { exclusion: exclusion_days });
      return { content: [{ type: "text" as const, text: `✅ MFA reset for user ${id}. Grace period: ${exclusion_days} day(s).` }] };
    }
  );

  server.tool(
    "jc_users_set_password",
    "Set a new password for a user, with optional force-reset on next login.",
    {
      id: z.string().describe("User ID"),
      password: z.string().min(8),
      force_reset: z.boolean().default(true).describe("Require password change on next login"),
    },
    async ({ id, password, force_reset }) => {
      await client.put(`/api/systemusers/${id}`, { password, password_recovery_email: undefined });
      if (force_reset) await client.post(`/api/systemusers/${id}`, { password_expired: true });
      return { content: [{ type: "text" as const, text: `✅ Password set for user ${id}. Force reset: ${force_reset}.` }] };
    }
  );

  server.tool(
    "jc_users_delete",
    "⚠️ DESTRUCTIVE — permanently delete a user. Irreversible. Confirm ID before calling.",
    { id: z.string().describe("User ID to delete") },
    async ({ id }) => {
      await client.del(`/api/systemusers/${id}`);
      return { content: [{ type: "text" as const, text: `✅ User ${id} permanently deleted.` }] };
    }
  );
}
