import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const rootDir = process.cwd();
const runtimeDir = join(rootDir, "dynamodb-local");
const jarPath = join(runtimeDir, "DynamoDBLocal.jar");
const libPath = join(runtimeDir, "DynamoDBLocal_lib");
const dataDir = join(rootDir, "dynamodb-data");
const pidPath = join(rootDir, ".dynamodb-local.pid");
const port = 8000;

async function isRunning() {
  try {
    await fetch(`http://127.0.0.1:${port}`);
    return true;
  } catch {
    return false;
  }
}

function downloadRuntime() {
  mkdirSync(runtimeDir, { recursive: true });

  if (process.platform === "win32") {
    const zipPath = join(rootDir, "dynamodb-local.zip");
    const command = [
      "$ErrorActionPreference='Stop'",
      `$zip = '${zipPath}'`,
      "$url = 'https://s3.us-west-2.amazonaws.com/dynamodb-local/dynamodb_local_latest.zip'",
      "Invoke-WebRequest -Uri $url -OutFile $zip -UseBasicParsing",
      `$runtime = '${runtimeDir}'`,
      "Expand-Archive -Path $zip -DestinationPath $runtime -Force",
      "Remove-Item $zip",
    ].join("; ");
    const result = spawnSync("powershell.exe", ["-NoProfile", "-Command", command], {
      cwd: rootDir,
      stdio: "inherit",
    });
    if (result.status !== 0) throw new Error("Failed to download DynamoDB Local");
  } else {
    const archivePath = join(rootDir, "dynamodb_local_latest.tar.gz");
    const download = spawnSync("curl", ["-L", "-o", archivePath, "https://s3.us-west-2.amazonaws.com/dynamodb-local/dynamodb_local_latest.tar.gz"], {
      cwd: rootDir,
      stdio: "inherit",
    });
    if (download.status !== 0) throw new Error("Failed to download DynamoDB Local");

    const extract = spawnSync("tar", ["-xzf", archivePath, "-C", runtimeDir], {
      cwd: rootDir,
      stdio: "inherit",
    });
    if (extract.status !== 0) throw new Error("Failed to extract DynamoDB Local");
  }

  if (!existsSync(jarPath)) throw new Error("DynamoDBLocal.jar was not found after download");
}

if (await isRunning()) {
  console.log(`DynamoDB Local is already running at http://localhost:${port}`);
  process.exit(0);
}

if (!existsSync(jarPath)) downloadRuntime();

mkdirSync(dataDir, { recursive: true });

const args = [
  `-Djava.library.path=${libPath}`,
  "-jar",
  jarPath,
  "-sharedDb",
  "-dbPath",
  dataDir,
  "-port",
  String(port),
];

const child = spawn("java", args, {
  cwd: rootDir,
  detached: true,
  stdio: "ignore",
  windowsHide: true,
});

writeFileSync(pidPath, String(child.pid));
child.unref();

for (let attempt = 0; attempt < 30; attempt += 1) {
  await new Promise((resolve) => setTimeout(resolve, 250));
  if (await isRunning()) {
    console.log(`DynamoDB Local started at http://localhost:${port}`);
    process.exit(0);
  }
}

throw new Error(`DynamoDB Local did not become ready on port ${port}`);
