// This adapter deliberately has no provider implementation. Tests can inject an
// in-memory adapter; mock mode records no token and never claims real delivery.
export function createEmailDelivery(mode) {
  return {
    async sendPasswordReset() {
      return { delivered: false, mode };
    },
    async sendActivation() {
      return { delivered: false, mode };
    },
  };
}
