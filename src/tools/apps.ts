import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { JumpCloudClient } from "../client.js";

export function registerAppTools(server: McpServer, client: JumpCloudClient) {
  server.tool(
    "jc_apps_list",
    "List all SSO/SAML applications configured in JumpCloud.",
    { limit: z.number().int().min(1).max(200).default(100), skip: z.number().int().min(0).default(0) },
    async ({ limit, skip }) => {
      const apps = await client.get<Record<string, unknown>[]>(`/api/v2/applications?limit=${limit}&skip=${skip}`);
      if (!apps.length) return { content: [{ type: "text" as const, text: "No applications found." }] };
      const lines = apps.map((a) => `id: ${a.id}  name: ${a.name}  sso_url: ${a.ssoUrl ?? "n/a"}`).join("\n");
      return { content: [{ type: "text" as const, text: lines }] };
    }
  );

  server.tool(
    "jc_apps_get_user",
    "List all applications a user is provisioned to.",
    { user_id: z.string() },
    async ({ user_id }) => {
      const data = await client.get<{ paths: { to: { id: string; type: string; attributes: { name?: string } } }[] }[]>(
        `/api/v2/users/${user_id}/associations?targets=application`
      );
      if (!data.length) return { content: [{ type: "text" as const, text: "User has no applications provisioned." }] };
      const lines = data.map((d) => {
        const app = d.paths?.[0]?.to;
        return app ? `id: ${app.id}  name: ${app.attributes?.name ?? "unknown"}` : "";
      }).filter(Boolean).join("\n");
      return { content: [{ type: "text" as const, text: lines }] };
    }
  );

  server.tool(
    "jc_apps_get_users",
    "List all users provisioned to an application.",
    {
      app_id: z.string(),
      limit: z.number().int().min(1).max(200).default(100),
      skip: z.number().int().min(0).default(0),
    },
    async ({ app_id, limit, skip }) => {
      const data = await client.get<{ paths: { to: { id: string; type: string; attributes: Record<string, unknown> } }[] }[]>(
        `/api/v2/applications/${app_id}/associations?targets=user&limit=${limit}&skip=${skip}`
      );
      if (!data.length) return { content: [{ type: "text" as const, text: "No users provisioned to this application." }] };
      const lines = data.map((d) => {
        const u = d.paths?.[0]?.to;
        return u ? `id: ${u.id}` : "";
      }).filter(Boolean).join("\n");
      return { content: [{ type: "text" as const, text: `${data.length} user(s):\n${lines}` }] };
    }
  );

  server.tool(
    "jc_apps_provision_user",
    "Grant a user access to a JumpCloud SSO application.",
    { app_id: z.string(), user_id: z.string() },
    async ({ app_id, user_id }) => {
      await client.post(`/api/v2/users/${user_id}/associations`, {
        id: app_id, type: "application", op: "add",
      });
      return { content: [{ type: "text" as const, text: `✅ User ${user_id} provisioned to app ${app_id}.` }] };
    }
  );

  server.tool(
    "jc_apps_deprovision_user",
    "Remove a user's access to a JumpCloud SSO application.",
    { app_id: z.string(), user_id: z.string() },
    async ({ app_id, user_id }) => {
      await client.post(`/api/v2/users/${user_id}/associations`, {
        id: app_id, type: "application", op: "remove",
      });
      return { content: [{ type: "text" as const, text: `✅ User ${user_id} deprovisioned from app ${app_id}.` }] };
    }
  );
}
