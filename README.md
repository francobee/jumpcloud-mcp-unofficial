# JumpCloud MCP (Unofficial)

An unofficial [Model Context Protocol](https://modelcontextprotocol.io) server for JumpCloud. Manage users, devices, groups, apps, commands, events, and policies directly from Claude — no browser required.

> **Unofficial.** Not affiliated with or endorsed by JumpCloud, Inc.

---

## What you can do

Ask Claude in plain language:

- *"Reset MFA for alice@company.com"*
- *"Which Windows devices haven't checked in for 30 days?"*
- *"Provision bob@company.com to the GitHub and Jira apps"*
- *"Show all failed SSO logins from yesterday"*
- *"Add all MacBooks to the MDM-Enforced device group"*
- *"Suspend the account for user ID abc123 and revoke all sessions"*

---

## Installation

### Prerequisites

- A JumpCloud account with admin access
- A JumpCloud API key — to generate one:
  1. Log in to the **JumpCloud Admin Console**
  2. Click your **name** in the top-right corner
  3. Select **My API Key**
  4. Click **Generate New API Key**, copy it immediately — it's only shown once

---

### Option A — Claude Desktop (recommended)

1. Download `jumpcloud-X.Y.Z.mcpb` from the [latest release](https://github.com/fbattikha/jumpcloud-mcp-unofficial/releases/latest)
2. Drag and drop the `.mcpb` file onto Claude Desktop
3. Enter your API key when prompted — stored securely in your OS keychain

---

### Option B — Claude Code CLI

```bash
# 1. Clone and build
git clone https://github.com/fbattikha/jumpcloud-mcp-unofficial.git
cd jumpcloud-mcp-unofficial
npm install
npm run build

# 2. Store your API key in the OS keychain (one-time setup — never stored in plaintext)
node dist/index.js --setup

# 3. Register with Claude Code — no API key in the command
claude mcp add jumpcloud --scope user -- node "$(pwd)/dist/index.js"
```

Start a new Claude Code session and the JumpCloud tools will be available.

To rotate or remove the key later:
```bash
node dist/index.js --setup      # overwrite with new key
node dist/index.js --clear-key  # remove from keychain
```

---

## Tools reference

Tools are named `jc_<category>_<action>` and group alphabetically in Claude's tool list.

### Users

<details>
<summary><code>jc_users_list</code> — list and search users</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `search` | string | no | Substring match on name, email, or username |
| `limit` | number | no | Max results (default 50, max 200) |
| `skip` | number | no | Pagination offset |

**Returns** id, name, email, state, MFA status for each user.

**Example prompts**
- *"List all users named Sarah"*
- *"Find the account for j.doe@company.com"*
- *"Show me all users — first 100"*
</details>

<details>
<summary><code>jc_users_get</code> — get full user details</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `id_or_email` | string | yes | User ID or email address |

**Returns** Full user object (all attributes).

**Example prompts**
- *"Get full details for alice@company.com"*
- *"Show me everything JumpCloud has on user ID abc123"*
</details>

<details>
<summary><code>jc_users_create</code> — create a new user account</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `email` | string | yes | User's email address |
| `username` | string | yes | JumpCloud username |
| `firstname` | string | yes | First name |
| `lastname` | string | yes | Last name |
| `password` | string | no | Initial password — omit to send activation email |
| `manager` | string | no | Manager's user ID |

**Example prompts**
- *"Create a JumpCloud account for Jane Doe, jane.doe@company.com, username jdoe"*
- *"Onboard new hire Bob Smith — email bob.smith@company.com, send him an activation email"*
</details>

<details>
<summary><code>jc_users_update</code> — update user attributes</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `id` | string | yes | User ID |
| `fields` | object | yes | Fields to update (e.g. `{ "firstname": "Jane", "manager": "xyz789" }`) |

**Example prompts**
- *"Update alice's last name to Smith (user ID abc123)"*
- *"Set the manager for user abc123 to user xyz789"*
</details>

<details>
<summary><code>jc_users_suspend</code> — suspend a user (revokes sessions)</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `id` | string | yes | User ID |

Revokes all active sessions and blocks login. Does not delete the account.

**Example prompts**
- *"Suspend user abc123 — they just left the company"*
- *"Lock out the account for user ID xyz456 immediately"*
</details>

<details>
<summary><code>jc_users_reactivate</code> — reactivate a suspended account</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `id` | string | yes | User ID |

**Example prompts**
- *"Reactivate user abc123 — they're coming back from leave"*
</details>

<details>
<summary><code>jc_users_unlock</code> — unlock a locked account</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `id` | string | yes | User ID |

Unlocks accounts locked after too many failed login attempts.

**Example prompts**
- *"Unlock the account for user abc123 — they're locked out"*
</details>

<details>
<summary><code>jc_users_reset_mfa</code> — reset MFA enrollment</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `id` | string | yes | User ID |
| `exclusion_days` | number | no | Grace period before MFA is required again (default 1, max 30) |

User will re-enroll on next login.

**Example prompts**
- *"Reset MFA for alice@company.com — she got a new phone"*
- *"Clear MFA for user abc123 with a 7-day grace period"*
</details>

<details>
<summary><code>jc_users_set_password</code> — set a new password</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `id` | string | yes | User ID |
| `password` | string | yes | New password (min 8 chars) |
| `force_reset` | boolean | no | Require change on next login (default true) |

**Example prompts**
- *"Set a temporary password for user abc123 and force reset on login"*
</details>

<details>
<summary><code>jc_users_delete</code> — ⚠️ permanently delete a user</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `id` | string | yes | User ID |

**Irreversible.** Permanently removes the account.

**Example prompts**
- *"Permanently delete user ID abc123 — confirmed"*
</details>

---

### Devices

<details>
<summary><code>jc_devices_list</code> — list managed devices</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `search` | string | no | Substring match on hostname or display name |
| `os` | string | no | Filter by OS (e.g. `Mac OS X`, `Windows`) |
| `limit` | number | no | Max results (default 50, max 200) |
| `skip` | number | no | Pagination offset |

**Returns** id, hostname, OS, serial number, agent version, last contact time.

**Example prompts**
- *"List all Windows devices"*
- *"Find devices with 'macbook' in the hostname"*
- *"Which devices haven't checked in since May 1st?"*
</details>

<details>
<summary><code>jc_devices_get</code> — get full device details</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `id` | string | yes | System ID |

**Example prompts**
- *"Show me full details for device ID sys123"*
</details>

<details>
<summary><code>jc_devices_update</code> — update device attributes</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `id` | string | yes | System ID |
| `fields` | object | yes | Fields to update (e.g. `{ "displayName": "Alice-MacBook" }`) |

**Example prompts**
- *"Rename device sys123 to 'Alice-MacBook-Pro'"*
</details>

<details>
<summary><code>jc_devices_lock</code> — remotely lock a device</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `id` | string | yes | System ID |

**Example prompts**
- *"Lock device sys123 remotely — it was left unattended"*
</details>

<details>
<summary><code>jc_devices_restart</code> — send a restart command</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `id` | string | yes | System ID |

**Example prompts**
- *"Restart device sys123 to apply pending updates"*
</details>

<details>
<summary><code>jc_devices_shutdown</code> — send a shutdown command</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `id` | string | yes | System ID |

**Example prompts**
- *"Shut down device sys123"*
</details>

<details>
<summary><code>jc_devices_erase</code> — ⚠️ remotely wipe a device</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `id` | string | yes | System ID |

**Irreversible.** All data on the device is wiped on next check-in.

**Example prompts**
- *"Remote wipe device sys123 — it's been reported stolen"*
</details>

<details>
<summary><code>jc_devices_get_users</code> — list users bound to a device</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `id` | string | yes | System ID |

**Example prompts**
- *"Who is assigned to device sys123?"*
</details>

---

### Groups

<details>
<summary><code>jc_groups_list_user</code> — list all user groups</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `limit` | number | no | Max results (default 100) |
| `skip` | number | no | Pagination offset |

**Example prompts**
- *"List all user groups in JumpCloud"*
- *"What groups do we have?"*
</details>

<details>
<summary><code>jc_groups_list_device</code> — list all device groups</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `limit` | number | no | Max results (default 100) |
| `skip` | number | no | Pagination offset |

**Example prompts**
- *"List all device groups"*
</details>

<details>
<summary><code>jc_groups_get_members</code> — list members of a group</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `group_id` | string | yes | Group ID |
| `type` | string | yes | `user` or `device` |
| `limit` | number | no | Max results (default 100) |
| `skip` | number | no | Pagination offset |

**Example prompts**
- *"Who's in user group grp123?"*
- *"List all devices in device group grp456"*
</details>

<details>
<summary><code>jc_groups_get_user</code> — get all groups a user belongs to</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `user_id` | string | yes | User ID |

**Example prompts**
- *"Which groups is user abc123 a member of?"*
- *"What groups does alice@company.com belong to?"*
</details>

<details>
<summary><code>jc_groups_add_user</code> — add a user to a group</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `group_id` | string | yes | Group ID |
| `user_id` | string | yes | User ID |

**Example prompts**
- *"Add user abc123 to group grp456"*
- *"Put alice in the Engineering user group"*
</details>

<details>
<summary><code>jc_groups_remove_user</code> — remove a user from a group</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `group_id` | string | yes | Group ID |
| `user_id` | string | yes | User ID |

**Example prompts**
- *"Remove user abc123 from the Contractors group"*
</details>

<details>
<summary><code>jc_groups_add_device</code> — add a device to a group</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `group_id` | string | yes | Group ID |
| `device_id` | string | yes | System ID |

**Example prompts**
- *"Add device sys123 to the MDM-Enforced device group"*
</details>

<details>
<summary><code>jc_groups_remove_device</code> — remove a device from a group</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `group_id` | string | yes | Group ID |
| `device_id` | string | yes | System ID |

**Example prompts**
- *"Remove device sys123 from the Windows-Patch group"*
</details>

---

### Apps

<details>
<summary><code>jc_apps_list</code> — list all SSO/SAML applications</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `limit` | number | no | Max results (default 100) |
| `skip` | number | no | Pagination offset |

**Example prompts**
- *"What SSO apps are configured in JumpCloud?"*
- *"List all applications"*
</details>

<details>
<summary><code>jc_apps_get_user</code> — list apps provisioned to a user</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `user_id` | string | yes | User ID |

**Example prompts**
- *"What apps does user abc123 have access to?"*
- *"Show me all applications alice@company.com is provisioned to"*
</details>

<details>
<summary><code>jc_apps_get_users</code> — list users provisioned to an app</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `app_id` | string | yes | Application ID |
| `limit` | number | no | Max results (default 100) |
| `skip` | number | no | Pagination offset |

**Example prompts**
- *"Who has access to app app123?"*
- *"List all users provisioned to the GitHub SSO application"*
</details>

<details>
<summary><code>jc_apps_provision_user</code> — grant a user app access</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `app_id` | string | yes | Application ID |
| `user_id` | string | yes | User ID |

**Example prompts**
- *"Give user abc123 access to app app456"*
- *"Provision alice to the Jira SSO app"*
</details>

<details>
<summary><code>jc_apps_deprovision_user</code> — remove a user's app access</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `app_id` | string | yes | Application ID |
| `user_id` | string | yes | User ID |

**Example prompts**
- *"Remove user abc123's access to app app456"*
- *"Deprovision the contractor from the GitHub app — they're done"*
</details>

---

### Commands

<details>
<summary><code>jc_commands_list</code> — list available commands</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `limit` | number | no | Max results (default 100) |
| `skip` | number | no | Pagination offset |

**Example prompts**
- *"What commands are available to run on devices?"*
</details>

<details>
<summary><code>jc_commands_get</code> — get command details including script</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `id` | string | yes | Command ID |

**Example prompts**
- *"Show me the script for command cmd123"*
</details>

<details>
<summary><code>jc_commands_run</code> — trigger a command on its target devices</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `id` | string | yes | Command ID |

**Example prompts**
- *"Run command cmd123"*
- *"Trigger the 'Clear Browser Cache' command"*
</details>

<details>
<summary><code>jc_commands_list_results</code> — check command execution output</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `command_id` | string | no | Filter results to a specific command |
| `limit` | number | no | Max results (default 20) |
| `skip` | number | no | Pagination offset |

**Example prompts**
- *"Show results for command cmd123"*
- *"Did the last run of cmd123 succeed?"*
</details>

---

### Events

<details>
<summary><code>jc_events_get</code> — query audit events</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `service` | string | no | `all`, `directory`, `ldap`, `mdm`, `password_manager`, `radius`, `sso`, `systems` (default `all`) |
| `limit` | number | no | Max results (default 25, max 100) |
| `start_date` | string | no | ISO 8601 date — e.g. `2026-05-01` |
| `end_date` | string | no | ISO 8601 date — e.g. `2026-05-31` |
| `user_id` | string | no | Filter to a specific user |

**Example prompts**
- *"Show all SSO events from yesterday"*
- *"List failed logins this week"*
- *"Pull all MDM events for the last 7 days"*
</details>

<details>
<summary><code>jc_events_get_user</code> — audit events for a specific user</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `user_id` | string | yes | User ID |
| `limit` | number | no | Max results (default 25) |
| `start_date` | string | no | ISO 8601 date |

**Example prompts**
- *"Show all recent activity for user abc123"*
- *"What has alice@company.com been doing in JumpCloud this month?"*
- *"Pull login history for user abc123 since 2026-05-01"*
</details>

---

### Policies

<details>
<summary><code>jc_policies_list</code> — list all policies</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `limit` | number | no | Max results (default 100) |
| `skip` | number | no | Pagination offset |

**Example prompts**
- *"List all JumpCloud policies"*
- *"What MDM and configuration profiles do we have?"*
</details>

<details>
<summary><code>jc_policies_get</code> — get full policy details</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `id` | string | yes | Policy ID |

**Example prompts**
- *"Show the configuration for policy pol123"*
</details>

<details>
<summary><code>jc_policies_get_results</code> — check policy compliance across devices</summary>

**Inputs**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `id` | string | yes | Policy ID |

**Returns** per-device compliance state and last update time.

**Example prompts**
- *"Which devices have policy pol123 applied successfully?"*
- *"Are there any compliance failures for the FileVault policy?"*
</details>

---

## Security

### Where your API key is stored

**Option A (MCPB / Claude Desktop):** Claude Desktop stores the key in your OS keychain — macOS Keychain, Windows Credential Manager, or Linux Secret Service (libsecret). It is never written to disk as plaintext. Claude reads it from the keychain at startup and passes it to the server process in memory only.

**Option B (Claude Code CLI):** The `--setup` command stores the key directly in your OS keychain using the same platform-native stores as Option A — `security(1)` on macOS, `cmdkey` on Windows, `secret-tool` on Linux. The key is **never written to `~/.claude.json`** or any config file. At runtime, the server reads the key from the keychain into memory and never writes it anywhere.

### Best practices

- **Principle of least privilege** — generate a dedicated API key for MCP use via **My API Key** in the Admin Console; don't reuse your personal admin key
- **Rotate regularly** — treat API keys like passwords: rotate periodically and immediately if exposed
- **Destructive tools are labelled** — `jc_users_delete` and `jc_devices_erase` carry ⚠️ warnings; Claude will confirm before calling them
- **API key is never hardcoded** — passed via environment variable at runtime; never appears in source code

---

## Development

```bash
git clone https://github.com/fbattikha/jumpcloud-mcp-unofficial.git
cd jumpcloud-mcp-unofficial
npm install

npm run dev        # run with tsx (no build step)
npm run build      # compile TypeScript → dist/

# Build + pack MCPB
npx esbuild src/index.ts --bundle --platform=node --format=esm \
  --outfile=server/index.js \
  --banner:js="import { createRequire } from 'module'; const require = createRequire(import.meta.url);"
npx @anthropic-ai/mcpb pack . dist/jumpcloud.mcpb
```

### Releasing a new version

```bash
npm version patch   # or minor / major
git push --follow-tags
```

GitHub Actions builds the bundle, packs the `.mcpb`, and attaches it to the release automatically.

---

## Disclaimer

This project is not affiliated with, maintained by, or endorsed by JumpCloud, Inc. JumpCloud is a trademark of JumpCloud, Inc.

## License

MIT
