import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { JumpCloudClient } from "../client.js";

export function registerPolicyTools(server: McpServer, client: JumpCloudClient) {
  server.tool(
    "jc_policies_list",
    "List all policies — MDM profiles, configuration profiles, password policies.",
    { limit: z.number().int().min(1).max(200).default(100), skip: z.number().int().min(0).default(0) },
    async ({ limit, skip }) => {
      const data = await client.get<{ results: Record<string, unknown>[] }>(
        `/api/v2/policies?limit=${limit}&skip=${skip}`
      );
      const policies = data.results ?? [];
      if (!policies.length) return { content: [{ type: "text" as const, text: "No policies found." }] };
      const lines = policies.map((p) => `id: ${p.id}  name: ${p.name}  template: ${(p.template as Record<string, unknown>)?.name ?? "custom"}`).join("\n");
      return { content: [{ type: "text" as const, text: lines }] };
    }
  );

  server.tool(
    "jc_policies_get",
    "Get full details for a policy, including its configuration values.",
    { id: z.string().describe("Policy ID") },
    async ({ id }) => {
      const policy = await client.get<Record<string, unknown>>(`/api/v2/policies/${id}`);
      return { content: [{ type: "text" as const, text: JSON.stringify(policy, null, 2) }] };
    }
  );

  server.tool(
    "jc_policies_get_results",
    "Check compliance status for a policy across all targeted devices.",
    { id: z.string().describe("Policy ID") },
    async ({ id }) => {
      const results = await client.get<Record<string, unknown>[]>(`/api/v2/policies/${id}/policystatuses`);
      if (!results.length) return { content: [{ type: "text" as const, text: "No results for this policy." }] };
      const lines = results.map((r) =>
        `system: ${r.system}  status: ${r.state}  updated: ${r.updated}`
      ).join("\n");
      return { content: [{ type: "text" as const, text: `${results.length} system(s):\n${lines}` }] };
    }
  );
}
