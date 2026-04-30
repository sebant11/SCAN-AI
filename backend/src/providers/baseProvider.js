export class BaseSchedulingProvider {
  constructor({ apiKey, providerName = "mock", baseUrl = "" }) {
    this.apiKey = apiKey;
    this.providerName = providerName;
    this.baseUrl = baseUrl;
  }

  async validateConnection() {
    throw new Error("validateConnection() must be implemented by subclass.");
  }

  async fetchSchedule() {
    throw new Error("fetchSchedule() must be implemented by subclass.");
  }

  async fetchHistoricalBookings() {
    throw new Error("fetchHistoricalBookings() must be implemented by subclass.");
  }

  async fetchClients() {
    throw new Error("fetchClients() must be implemented by subclass.");
  }
}
