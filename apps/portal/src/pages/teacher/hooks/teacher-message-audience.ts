const MAX_MESSAGE_RECIPIENTS = 100;

/** The existing send endpoints admit at most 100 explicit recipients per write. */
export async function sendCompleteAudience(
  recipientIds: string[],
  send: (batch: string[]) => Promise<unknown>
): Promise<void> {
  const uniqueIds = [...new Set(recipientIds)];
  // Keep the existing atomic single-request path and its error contract.
  if (uniqueIds.length <= MAX_MESSAGE_RECIPIENTS) {
    await send(uniqueIds);
    return;
  }
  let accepted = 0;
  for (let offset = 0; offset < uniqueIds.length; offset += MAX_MESSAGE_RECIPIENTS) {
    const batch = uniqueIds.slice(offset, offset + MAX_MESSAGE_RECIPIENTS);
    try {
      await send(batch);
      accepted += batch.length;
    } catch {
      // Never replay a possibly accepted write or claim that the audience was
      // fully sent. Earlier requests are committed; the failed one is unknown.
      throw new Error(
        `${accepted} of ${uniqueIds.length} recipients were accepted before a send failed. ` +
          'The failed batch may have been delivered. Check sent history; do not resend the whole audience.'
      );
    }
  }
}
