import { MockSchedulingProvider } from "./mockProvider.js";

const PROVIDERS = {
  mock: MockSchedulingProvider,
  square: MockSchedulingProvider,
  stripe: MockSchedulingProvider,
};

export function createProvider(connection = {}) {
  const providerName = connection.providerName || "mock";
  const ProviderClass = PROVIDERS[providerName] || MockSchedulingProvider;
  return new ProviderClass({
    providerName,
    apiKey: connection.apiKey || "",
    baseUrl: connection.baseUrl || "",
  });
}
