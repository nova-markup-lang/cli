// @ts-check

class OutputBuffer {
  constructor() {
    this.lines = [];
  }

  push(s) {
    this.lines.push(s);
    return this;
  }

  emit(s) {
    this.lines.push(s, "\n");
    return this;
  }

  indent(n) {
    this.lines.push("  ".repeat(n));
    return this;
  }

  line(s) {
    this.lines.push(s, "\n");
    return this;
  }

  join() {
    return this.lines.join("");
  }
}

module.exports = { OutputBuffer };
