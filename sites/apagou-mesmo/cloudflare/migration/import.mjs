import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { getStore } from "@netlify/blobs";

// Local validation uses an in-memory database and prints aggregate counts only.
const local = process.argv.includes("--validate");
function required(name) {
  if (!process.env[name]) throw new Error("Missing " + name);
  return process.env[name];
}
const siteID = required("NETLIFY_SITE_ID");
const token = required("NETLIFY_AUTH_TOKEN");
const db = local ? new DatabaseSync(":memory:") : null;
const remote = local ? null : "https://api.cloudflare.com/client/v4/accounts/" +
  required("CLOUDFLARE_ACCOUNT_ID") + "/d1/database/" + required("D1_DATABASE_ID") + "/query";
const cfToken = local ? null : required("CLOUDFLARE_API_TOKEN");
async function execute(sql, params = []) {
  if (db) return db.prepare(sql).run(...params);
  const response = await fetch(remote, {
    method: "POST", headers: {Authorization: "Bearer " + cfToken, "Content-Type": "application/json"},
    body: JSON.stringify({sql, params})
  });
  const answer = await response.json();
  if (!response.ok || !answer.success || !answer.result?.[0]?.success)
    throw new Error("D1 rejected the migration operation (" + response.status + ")");
}
async function netlify(path) {
  const response = await fetch("https://api.netlify.com/api/v1/sites/" + siteID + path, {
    headers: {Authorization: "Bearer " + token}
  });
  if (!response.ok) throw new Error("Identity request failed (" + response.status + ")");
  return response.json();
}
const schema = await readFile(new URL("staging.sql", import.meta.url), "utf8");
for (const sql of schema.split(";").filter(part => part.trim())) await execute(sql);
const run = randomUUID();
await execute("INSERT INTO imports(id,started_at) VALUES (?,?)", [run,new Date().toISOString()]);
const site = await netlify("");
let accounts = 0, blobs = 0;
for (let page = 1; ; page++) {
  const result = await netlify("/identity/" + site.identity_instance_id + "/users?per_page=100&page=" + page);
  const users = Array.isArray(result) ? result : result.users;
  if (!Array.isArray(users)) throw new Error("Unexpected Identity response");
  for (const user of users) {
    await execute("INSERT INTO imported_accounts VALUES (?,?,?,?,?)",
      [run,user.id,user.email,user.confirmed_at ?? null,JSON.stringify(user)]);
    accounts++;
  }
  if (users.length < 100) break;
}
const store = getStore({name:"workspace-activity-v1",siteID,token,consistency:"strong"});
for await (const page of store.list({paginate:true})) {
  for (const {key} of page.blobs) {
    const blob = await store.getWithMetadata(key,{type:"json"});
    if (!blob) throw new Error("Workspace changed during inventory. Run again.");
    await execute("INSERT INTO imported_workspace VALUES (?,?,?,?,?)",
      [run,key,blob.etag,JSON.stringify(blob.data),JSON.stringify(blob.metadata ?? {})]);
    blobs++;
  }
}
await execute("UPDATE imports SET completed_at=?,account_count=?,blob_count=? WHERE id=?",
  [new Date().toISOString(),accounts,blobs,run]);
console.log(JSON.stringify({target: local ? "memory" : "D1 staging", accounts,blobs}));
db?.close();
