export const RELAY_MAX_INPUT_BYTES = 8192;
export const RELAY_MAX_OUTPUT_TOKENS = 1024;

// Shared site-wide chat limit, measured independently of the provider's tokenizer.
export function relayInputSize(messages: unknown) {
  return new TextEncoder().encode(JSON.stringify(messages)).byteLength;
}
