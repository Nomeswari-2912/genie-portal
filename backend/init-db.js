import { createTables } from "./db.js";

console.log("Creating DynamoDB tables...");
await createTables();
console.log("Done!");
process.exit(0);
