import { existsSync, readFileSync, unlinkSync } from "node:fs";
import { join } from "node:path";

const pidPath = join(process.cwd(), ".dynamodb-local.pid");

if (!existsSync(pidPath)) {
  console.log("DynamoDB Local is not running from this project.");
  process.exit(0);
}

const pid = Number(readFileSync(pidPath, "utf8").trim());
if (!Number.isInteger(pid) || pid <= 0) {
  unlinkSync(pidPath);
  console.log("Removed invalid DynamoDB Local PID.");
  process.exit(0);
}

try {
  process.kill(pid);
  unlinkSync(pidPath);
  console.log("DynamoDB Local stopped.");
} catch (error) {
  unlinkSync(pidPath);
  if (error.code === "ESRCH") {
    console.log("DynamoDB Local is already stopped.");
  } else {
    throw error;
  }
}
