// Menyiapkan lingkungan browser palsu (jsdom) untuk tes UI. Impor file ini PALING AWAL.
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/kopi-senja", pretendToBeVisual: true });
for (const k of ["window", "document", "navigator", "localStorage", "HTMLElement", "HTMLInputElement", "Node", "Event", "KeyboardEvent", "MouseEvent", "MutationObserver", "getComputedStyle", "FormData", "HTMLFormElement", "HTMLButtonElement", "HTMLTextAreaElement"]) {
  Object.defineProperty(globalThis, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true });
}
Object.defineProperty(globalThis, "self", { value: dom.window, configurable: true, writable: true }); // dibutuhkan next/link
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
