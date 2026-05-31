// JumpCloud MCP server — full IT ops via stdio transport
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createInterface } from "node:readline/promises";
import { JumpCloudClient } from "./client.js";
import { getKeyFromKeychain, storeKeyInKeychain, deleteKeyFromKeychain } from "./keychain.js";
import { registerUserTools } from "./tools/users.js";
import { registerDeviceTools } from "./tools/devices.js";
import { registerGroupTools } from "./tools/groups.js";
import { registerAppTools } from "./tools/apps.js";
import { registerCommandTools } from "./tools/commands.js";
import { registerEventTools } from "./tools/events.js";
import { registerPolicyTools } from "./tools/policies.js";

// --setup: store API key in OS keychain, then exit
if (process.argv.includes("--setup")) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const key = (await rl.question("JumpCloud API key: ")).trim();
  rl.close();
  if (!key) { console.error("No key provided."); process.exit(1); }
  storeKeyInKeychain(key);
  console.log("✅ API key stored in keychain. You can now register the MCP server without --env.");
  process.exit(0);
}

// --clear-key: remove key from keychain
if (process.argv.includes("--clear-key")) {
  deleteKeyFromKeychain();
  console.log("✅ API key removed from keychain.");
  process.exit(0);
}

// Key resolution: env var → keychain → fail
const apiKey = process.env.JUMPCLOUD_API_KEY ?? getKeyFromKeychain();
if (!apiKey) {
  console.error(
    "JumpCloud API key not found.\n" +
    "  Store in keychain (recommended): node dist/index.js --setup\n" +
    "  Or set env var:                  JUMPCLOUD_API_KEY=jca_... node dist/index.js"
  );
  process.exit(1);
}

const client = new JumpCloudClient(apiKey);
const server = new McpServer({ name: "jumpcloud", version: "1.0.0" });

registerUserTools(server, client);
registerDeviceTools(server, client);
registerGroupTools(server, client);
registerAppTools(server, client);
registerCommandTools(server, client);
registerEventTools(server, client);
registerPolicyTools(server, client);

const transport = new StdioServerTransport();
await server.connect(transport);
