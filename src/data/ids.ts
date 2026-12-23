// Ids are created on the device, without network, and kept when the data reaches the server.
// crypto.randomUUID() needs a secure context: HTTPS or localhost.
export function newId(): string {
  return crypto.randomUUID();
}
