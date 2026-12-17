// Text and DOM images stay on the page. The model only uses the common
// width, height and Canvas2D drawing API, including in a rendering worker.
export function drawingCanvas(): HTMLCanvasElement {
  if (typeof document !== "undefined") return document.createElement("canvas");
  return new OffscreenCanvas(1, 1) as unknown as HTMLCanvasElement;
}
