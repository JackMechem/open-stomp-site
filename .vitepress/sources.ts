import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

// Where the three repositories' checkouts are: CI sets these; locally they default to checkouts next to this one.
export const SITE = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const near = (name: string) => join(SITE, "..", name);
export const FIRMWARE = resolve(process.env.OPEN_STOMP_FIRMWARE ?? near("open-stomp-firmware"));
export const MANAGER = resolve(process.env.OPEN_STOMP_MANAGER ?? near("open-stomp-manager"));
export const LIB = resolve(process.env.OPEN_STOMP_LIB ?? near("open-stomp-lib"));
export const GH = "https://github.com/JackMechem";
