export function isValidAdSenseClient(clientId: string | undefined): boolean {
  return /^ca-pub-\d{10,20}$/.test((clientId ?? "").trim());
}

export function formatAdsTxtLine(clientId: string | undefined): string | null {
  const trimmed = (clientId ?? "").trim();
  const match = trimmed.match(/^(?:ca-)?(pub-\d{10,20})$/);
  if (!match) {
    return null;
  }
  return `google.com, ${match[1]}, DIRECT, f08c47fec0942fa0\n`;
}
