import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { JumpCloudClient } from "../client.js";

export function registerCommandTools(server: McpServer, client: JumpCloudClient) {
  server.tool(
    "jc_commands_list",
    "List all saved commands available to run on managed devices.",
    { limit: z.number().int().min(1).max(200).default(100), skip: z.number().int().min(0).default(0) },
    async ({ limit, skip }) => {
      const data = await client.get<{ results: Record<string, unknown>[]; totalCount: number }>(
        `/api/commands?limit=${limit}&skip=${skip}`
      );
      const cmds = data.results ?? [];
      if (!cmds.length) return { content: [{ type: "text" as const, text: "No commands found." }] };
      const lines = cmds.map((c) => `id: ${c.id}  name: ${c.name}  os: ${c.commandType}`).join("\n");
      return { content: [{ type: "text" as const, text: `${data.totalCount} total · showing ${cmds.length}\n\n${lines}` }] };
    }
  );

  server.tool(
    "jc_commands_get",
    "Get full details for a command, including the script body.",
    { id: z.string().describe("Command ID") },
    async ({ id }) => {
      const cmd = await client.get<Record<string, unknown>>(`/api/commands/${id}`);
      return { content: [{ type: "text" as const, text: JSON.stringify(cmd, null, 2) }] };
    }
  );

  server.tool(
    "jc_commands_run",
    "Trigger a command to execute on its associated devices.",
    { id: z.string().describe("Command ID to run") },
    async ({ id }) => {
      await client.post(`/api/runCommand`, { _id: id });
      return { content: [{ type: "text" as const, text: `✅ Command ${id} triggered. Use jc_commands_list_results to check output.` }] };
    }
  );

  server.tool(
    "jc_commands_list_results",
    "List recent execution results for commands. Optionally filter by command ID.",
    {
      command_id: z.string().optional().describe("Filter by command ID"),
      limit: z.number().int().min(1).max(100).default(20),
      skip: z.number().int().min(0).default(0),
    },
    async ({ command_id, limit, skip }) => {
      const params = new URLSearchParams({ limit: String(limit), skip: String(skip) });
      if (command_id) params.set("filter", `command:eq:${command_id}`);
      const data = await client.get<{ results: Record<string, unknown>[] }>(`/api/commandresults?${params}`);
      const results = data.results ?? [];
      if (!results.length) return { content: [{ type: "text" as const, text: "No results found." }] };
      const lines = results.map((r) =>
        `id: ${r.id}  command: ${r.command}  exit: ${r.exitCode}  time: ${r.responseTime}\n${r.response ?? ""}`
      ).join("\n\n---\n\n");
      return { content: [{ type: "text" as const, text: lines }] };
    }
  );
}
