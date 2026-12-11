// The newest Open Stomp firmware and Open Stomp Manager releases, for the Download and home pages. Read from GitHub
// when the site builds (with CI's token when there is one); if GitHub can't be reached, from the versions in the
// checkouts, with the file names the releases use.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { FIRMWARE, GH, MANAGER } from "./.vitepress/sources";

export interface Firmware {
  version: string;
  build: number | null;
  file: string;
  url: string;
  sha256: string | null;
  page: string;
  /** the oldest Open Stomp Manager that installs it */
  minManager: string | null;
}
export interface Manager {
  version: string;
  page: string;
  files: Record<"deb" | "rpm" | "appimage" | "dmg" | "exe", string>;
}
export interface Releases {
  firmware: Firmware;
  manager: Manager;
}
declare const data: Releases;
export { data };

type Asset = { name: string; browser_download_url: string };
type GhRelease = { tag_name: string; html_url: string; assets: Asset[] };

async function latest(repo: string): Promise<GhRelease | null> {
  const headers: Record<string, string> = { accept: "application/vnd.github+json", "user-agent": "open-stomp-site" };
  if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  try {
    const r = await fetch(`https://api.github.com/repos/JackMechem/${repo}/releases/latest`, { headers });
    if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
    return (await r.json()) as GhRelease;
  } catch (e) {
    console.warn(`releases.data: ${repo}'s newest release not read (${e}); using the checkout's version`);
    return null;
  }
}

async function text(url: string | undefined) {
  if (!url) return null;
  try {
    const r = await fetch(url);
    return r.ok ? await r.text() : null;
  } catch {
    return null;
  }
}

function read(file: string, re: RegExp) {
  try {
    return readFileSync(file, "utf8").match(re)?.[1] ?? null;
  } catch {
    return null;
  }
}

async function firmware(): Promise<Firmware> {
  const gh = await latest("open-stomp-firmware");
  const mk = join(FIRMWARE, "firmware", "version.mk");
  const version = gh?.tag_name.replace(/^v/, "") ?? read(mk, /^VERSION = (\S+)/m) ?? "?";
  const file = `open-stomp-${version}.bin`;
  const asset = (name: string) => gh?.assets.find((a) => a.name === name)?.browser_download_url;
  const manifest = await text(asset(`open-stomp-${version}.json`));
  const m = manifest ? (JSON.parse(manifest) as { build?: number; sha256?: string; minManager?: string }) : {};
  const sha = m.sha256 ?? (await text(asset(`${file}.sha256`)))?.trim().split(/\s+/)[0] ?? null;
  const fromMk = !gh || read(mk, /^VERSION = (\S+)/m) === version;
  return {
    version,
    build: m.build ?? (fromMk ? Number(read(mk, /^BUILD = (\d+)/m)) || null : null),
    file,
    url: asset(file) ?? `${GH}/open-stomp-firmware/releases/download/v${version}/${file}`,
    sha256: sha && /^[0-9a-f]{64}$/.test(sha) ? sha : null,
    page: gh?.html_url ?? `${GH}/open-stomp-firmware/releases`,
    minManager: m.minManager ?? (fromMk ? read(mk, /^MIN_MANAGER = (\S+)/m) : null),
  };
}

async function manager(): Promise<Manager> {
  const gh = await latest("open-stomp-manager");
  const version = gh?.tag_name.replace(/^v/, "") ?? read(join(MANAGER, "Cargo.toml"), /^version = "([^"]+)"/m) ?? "?";
  const name = (platform: string) => `open-stomp-manager-v${version}-${platform}`;
  const url = (platform: string) =>
    gh?.assets.find((a) => a.name === name(platform))?.browser_download_url ??
    `${GH}/open-stomp-manager/releases/download/v${version}/${name(platform)}`;
  return {
    version,
    page: gh?.html_url ?? `${GH}/open-stomp-manager/releases`,
    files: {
      deb: url("linux-x86_64.deb"),
      rpm: url("linux-x86_64.rpm"),
      appimage: url("linux-x86_64.AppImage"),
      dmg: url("macos-universal.dmg"),
      exe: url("windows-x86_64-setup.exe"),
    },
  };
}

export default {
  async load(): Promise<Releases> {
    const [f, m] = await Promise.all([firmware(), manager()]);
    return { firmware: f, manager: m };
  },
};
