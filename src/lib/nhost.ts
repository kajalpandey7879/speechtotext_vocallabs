import { createClient } from "@nhost/nhost-js";

const region = import.meta.env.VITE_NHOST_REGION || "";
const subdomain = import.meta.env.VITE_NHOST_SUBDOMAIN || "";

export const hasNhostConfig = Boolean(region && subdomain);

export const nhost = createClient({
  region: region || "local",
  subdomain: subdomain || "local",
});
