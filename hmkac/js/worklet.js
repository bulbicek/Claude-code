registerProcessor('tap', class extends AudioWorkletProcessor {
  process([input]) {
    if (input[0]) this.port.postMessage(Int16Array.from(input[0], v => Math.max(-1, Math.min(1, v)) * 32767));
    return true;
  }
});
