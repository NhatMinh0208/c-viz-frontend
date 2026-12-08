import "@testing-library/jest-dom";
import { deserialize, serialize } from "v8";

// Jest 27's jsdom does not expose structuredClone.
global.structuredClone = <T>(value: T): T => deserialize(serialize(value));
