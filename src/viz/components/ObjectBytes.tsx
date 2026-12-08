import type { BytesDisplayOption } from "../../App";
import { decimalAddressToHex, displayBytes } from "../../utils/utils";

interface ObjectBytesProps {
  bytes: number[];
  format: BytesDisplayOption;
}

export default function ObjectBytes({ bytes, format }: ObjectBytesProps) {
  const lines = [];
  for (let offset = 0; offset < bytes.length; offset += 4) {
    const row = bytes.slice(offset, offset + 4);
    lines.push(
      `0x${decimalAddressToHex(offset)}: ${displayBytes(row, format)}`,
    );
  }

  return (
    <pre
      aria-label="Object bytes"
      className="m-0 p-2 border rounded"
      style={{ maxHeight: "20rem", overflow: "auto" }}
    >
      {lines.length ? lines.join("\n") : "No bytes"}
    </pre>
  );
}
