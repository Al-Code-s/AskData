import { createRequire } from "node:module";
import { networkInterfaces } from "node:os";
import { spawn } from "node:child_process";

const require = createRequire(import.meta.url);
const [mode, ...args] = process.argv.slice(2);
const publicUrl = process.env.APP_URL ? new URL(process.env.APP_URL) : null;
const localAddresses = Object.values(networkInterfaces()).flat().filter(Boolean);
const localAddress = localAddresses.find(address => address.address === publicUrl?.hostname);
const hostname = process.env.APP_BIND_HOST || localAddress?.address || "0.0.0.0";
const next = spawn(process.execPath, [require.resolve("next/dist/bin/next"), mode, "--hostname", hostname, ...args], {
  stdio: "inherit",
});
next.on("exit", code => { process.exitCode = code ?? 1; });
