// 站點適配器註冊中心

import { normalizeDomain } from "../../shared/optimizer.js";
import { AmazonAdapter } from "./amazon-adapter.js";
import { GenericAdapter } from "./generic-adapter.js";
import { MomoAdapter } from "./momo-adapter.js";
import { PchomeAdapter } from "./pchome-adapter.js";
import { ShopeeAdapter } from "./shopee-adapter.js";

export function resolveAdapter(hostname, remoteConfig = null) {
  const domain = normalizeDomain(hostname);

  if (domain.endsWith("momoshop.com.tw")) {
    return new MomoAdapter(remoteConfig);
  }
  if (domain.endsWith("pchome.com.tw")) {
    return new PchomeAdapter(remoteConfig);
  }
  if (domain.endsWith("shopee.tw")) {
    return new ShopeeAdapter(remoteConfig);
  }
  if (domain.includes("amazon.")) {
    return new AmazonAdapter(remoteConfig);
  }
  return new GenericAdapter(remoteConfig);
}
