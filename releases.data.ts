// The newest Open Stomp firmware and Open Stomp Manager releases, for the Download and home pages. Read from GitHub
// when the site builds (with CI's token when there is one); if GitHub can't be reached, from the versions in the
// checkouts, with the file names the releases use. Also the newest beta (pre-release) of each, when it's newer than
// the stable release.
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
  /** the Manager it was made for (shows all of its features) */
  recommendedManager: string | null;
}
export interface Manager {
  version: string;
  page: string;
  files: Record<"deb" | "rpm" | "appimage" | "dmg" | "exe", string>;
}
export interface Releases {
  firmware: Firmware;
  manager: Manager;
  firmwareBeta: Firmware | null;
  managerBeta: Manager | null;
}
declare const data: Releases;
export { data };

type Asset = { name: string; browser_download_url: string };
type GhRelease = { tag_name: string; html_url: string; assets: Asset[]; draft?: boolean; prerelease?: boolean };

async function api<T>(repo: string, path: string): Promise<T | null> {
  const headers: Record<string, string> = { accept: "application/vnd.github+json", "user-agent": "open-stomp-site" };
  if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  try {
    const r = await fetch(`https://api.github.com/repos/JackMechem/${repo}/${path}`, { headers });
    if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
    return (await r.json()) as T;
  } catch (e) {
    console.warn(`releases.data: ${repo}'s ${path} not read (${e})`);
    return null;
  }
}

const latest = (repo: string) => api<GhRelease>(repo, "releases/latest");

/** "1.2.3-beta.1" → [1, 2, 3] */
const parts = (v: string) => v.replace(/^v/, "").split("-")[0].split(".").map(Number);
const newer = (a: string, b: string) => {
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
};

/** The newest published pre-release, if it's a beta of a version newer than the stable release `stable`. */
async function newestBeta(repo: string, stable: string): Promise<GhRelease | null> {
  const list = await api<GhRelease[]>(repo, "releases?per_page=30");
  const beta = (list ?? [])
    .filter((r) => !r.draft && r.prerelease && /^v?\d+\.\d+\.\d+-/.test(r.tag_name))
    .sort((a, b) => (newer(a.tag_name, b.tag_name) ? -1 : newer(b.tag_name, a.tag_name) ? 1 : 0))[0];
  return beta && newer(beta.tag_name, stable) ? beta : null;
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

async function firmware(gh: GhRelease | null): Promise<Firmware> {
  const mk = join(FIRMWARE, "firmware", "version.mk");
  const version = gh?.tag_name.replace(/^v/, "") ?? read(mk, /^VERSION = (\S+)/m) ?? "?";
  const file = `open-stomp-${version}.bin`;
  const asset = (name: string) => gh?.assets.find((a) => a.name === name)?.browser_download_url;
  const manifest = await text(asset(`open-stomp-${version}.json`));
  const m = manifest ? (JSON.parse(manifest) as { build?: number; sha256?: string; minManager?: string; recommendedManager?: string }) : {};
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
    recommendedManager: m.recommendedManager ?? null,
  };
}

async function manager(gh: GhRelease | null): Promise<Manager> {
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
    const [fg, mg] = await Promise.all([latest("open-stomp-firmware"), latest("open-stomp-manager")]);
    const [f, m] = await Promise.all([firmware(fg), manager(mg)]);
    const [fb, mb] = await Promise.all([newestBeta("open-stomp-firmware", f.version), newestBeta("open-stomp-manager", m.version)]);
    return { firmware: f, manager: m, firmwareBeta: fb && (await firmware(fb)), managerBeta: mb && (await manager(mb)) };
  },
};
