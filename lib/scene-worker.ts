import { createRenderer } from "./scene-renderer";
import type { SceneCommand, SceneEvent, SceneInit } from "./scene-layout";

let renderer: ReturnType<typeof createRenderer> | undefined;
const emit = (message: SceneEvent) => self.postMessage(message);

self.onmessage = ({ data }: MessageEvent<SceneInit | SceneCommand>) => {
  if (data.type === "init") {
    if (typeof self.requestAnimationFrame !== "function") {
      emit({ type: "failed" });
      return;
    }
    renderer = createRenderer(data.canvas, data.props, emit);
  } else {
    renderer?.receive(data);
  }
};
