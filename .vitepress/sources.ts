import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

// Where the other repositories' checkouts are: CI sets these; locally they default to checkouts next to this one.
export const SITE = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const near = (name: string) => join(SITE, "..", name);
export const FIRMWARE = resolve(process.env.OPEN_STOMP_FIRMWARE ?? near("open-stomp-firmware"));
export const MANAGER = resolve(process.env.OPEN_STOMP_MANAGER ?? near("open-stomp-manager"));
export const LIB = resolve(process.env.OPEN_STOMP_LIB ?? near("open-stomp-lib"));
// the effects library: its main branch in both sets of docs (it isn't tied to firmware releases)
export const EFFECTS = resolve(process.env.OPEN_STOMP_EFFECTS ?? near("open-stomp-effects"));
export const GH = "https://github.com/JackMechem";
// the community server (an invite that doesn't expire)
export const DISCORD = "https://discord.gg/PRADes59ZH";

// Which docs this build is (the site is built twice, .github/workflows/pages.yml): "stable", from the newest stable
// releases, at the site's root, or "beta", from the main branches (the newest betas and what's coming), under /beta/.
export const CHANNEL: "stable" | "beta" = process.env.SITE_CHANNEL === "beta" ? "beta" : "stable";
