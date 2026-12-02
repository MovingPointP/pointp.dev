// 公開する。ステージした中身からイメージを作って GHCR に push し、digest を k8s/kustomization.yaml に書いて、コミットを 1 つ作る
// - 作業中のフォルダではなく、git write-tree で固めたステージの中身から作る（Git に入っていないファイルを混ぜない）
// - コミットの Dockerfile・html/・nginx/ が、イメージを作った中身と同じであることを最後に確かめる
// 使い方: src/ を変えたら先に npm run build で html/ を作り直す。変更を git add してから
//         node scripts/publish.mjs "<コミットメッセージ>"（先に docker login ghcr.io が要る）
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const IMAGE = "ghcr.io/movingpointp/pointp.dev";
const KUSTOMIZATION = "k8s/kustomization.yaml";
// イメージに入るもの
const IMAGE_PATHS = ["Dockerfile", "html", "nginx"];

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const fail = (message) => {
  console.error(`publish: ${message}`);
  process.exit(1);
};

const message = process.argv[2];
if (!message) fail('コミットメッセージを渡してください: node scripts/publish.mjs "feat: ..."');

process.chdir(git("rev-parse", "--show-toplevel"));
if (git("branch", "--show-current") !== "main") fail("main で実行してください");
// 署名のないコミットは Argo CD が同期しないので、イメージを push する前に止める
if (git("config", "--bool", "--default", "false", "commit.gpgsign") !== "true") fail("commit.gpgsign が有効ではありません");
// ステージしていない変更や新しいファイルはイメージに入らないので、入れ忘れとして止める
if (git("diff", "--name-only", "--", ...IMAGE_PATHS)) fail("ステージしていない変更があります（git add してください）");
if (git("ls-files", "--others", "--exclude-standard", "--", ...IMAGE_PATHS)) fail("Git に入っていないファイルがあります（git add してください）");

const digestLine = /^(\s*digest: )sha256:[0-9a-f]{64}$/gm;
const kustomization = readFileSync(KUSTOMIZATION, "utf8");
if (kustomization.match(digestLine)?.length !== 1) fail(`${KUSTOMIZATION} に digest の行がちょうど 1 つではありません`);

const tree = git("write-tree");
const tag = `${IMAGE}:${tree.slice(0, 12)}`;
const tempDir = mkdtempSync(join(tmpdir(), "pointp-publish-"));
const metadata = join(tempDir, "metadata.json");
// 途中で止まったときも消す
process.on("exit", () => rmSync(tempDir, { recursive: true, force: true }));

// git archive の tar をそのまま docker に渡す（PowerShell 5.1 のパイプはバイト列を壊すので、ここでつなぐ）
const run = (child, name) =>
  new Promise((resolve) => {
    child.on("error", (error) => fail(`${name} を動かせませんでした: ${error.message}`));
    child.on("close", resolve);
  });
const archive = spawn("git", ["archive", tree], { stdio: ["ignore", "pipe", "inherit"] });
const build = spawn(
  "docker",
  ["buildx", "build", "--platform", "linux/amd64", "--provenance=false", "--sbom=false", "--push", "--metadata-file", metadata, "-t", tag, "-"],
  { stdio: ["pipe", "inherit", "inherit"] },
);
// docker が先に終わったときの書き込みの失敗は、下の終了コードで止める
build.stdin.on("error", () => {});
archive.stdout.pipe(build.stdin);
const [archiveCode, buildCode] = await Promise.all([run(archive, "git"), run(build, "docker")]);
if (archiveCode !== 0 || buildCode !== 0) fail(`イメージを作れませんでした（git archive: ${archiveCode}、docker: ${buildCode}）`);

const digest = JSON.parse(readFileSync(metadata, "utf8"))["containerimage.digest"];
if (!/^sha256:[0-9a-f]{64}$/.test(digest ?? "")) fail(`digest を読めませんでした: ${digest}`);

writeFileSync(KUSTOMIZATION, kustomization.replace(digestLine, `$1${digest}`));
git("add", KUSTOMIZATION);
execFileSync("git", ["commit", "-m", message], { stdio: "inherit" });

for (const path of IMAGE_PATHS) {
  if (git("rev-parse", `HEAD:${path}`) !== git("rev-parse", `${tree}:${path}`)) fail(`コミットの ${path} がイメージと違います`);
}
if (git("log", "-1", "--format=%G?") !== "G") fail("コミットに正しい署名がありません（push しないでください）");

console.log(`\n${tag}@${digest}\nコミットしました。git push で公開します。`);
