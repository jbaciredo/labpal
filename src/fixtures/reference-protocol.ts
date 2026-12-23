import { ProtocolSchema, type Protocol } from "../data";
import referenceProtocolData from "./reference-protocol.json";

// Reference protocol used to develop and test without the extraction service.
// It is checked with the same schema as real data, so a typo in the file fails loudly.
export function loadReferenceProtocol(): Protocol {
  return ProtocolSchema.parse(referenceProtocolData);
}
