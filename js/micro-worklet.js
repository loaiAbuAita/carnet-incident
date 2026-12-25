class Micro extends AudioWorkletProcessor {
  constructor() { super(); this.t = new Float32Array(2048); this.n = 0; }
  process([[c]]) {
    if (c) for (const x of c) {
      this.t[this.n++] = x;
      if (this.n === this.t.length) { this.port.postMessage(this.t.slice()); this.n = 0; }
    }
    return true;
  }
}
registerProcessor("micro", Micro);
