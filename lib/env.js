// @ts-check

class Env {
  /** @param {Env|null} [parent] */
  constructor(parent) {
    /** @type {{ [key: string]: any }} */ this.vars = {};
    /** @type {{ [key: string]: any }} */ this.macros = {};
    /** @type {Env|null} */ this.parent = parent || null;
  }

  /** @param {string} name @returns {any} */
  get(name) {
    if (name in this.vars) return this.vars[name];
    if (this.parent) return this.parent.get(name);
    return;
  }

  /** @param {string} name @returns {boolean} */
  has(name) {
    if (name in this.vars) return true;
    if (this.parent) return this.parent.has(name);
    return false;
  }

  /** @param {string} name @param {any} value */
  set(name, value) {
    this.vars[name] = value;
  }

  /** @param {string} name @param {any} macro */
  defMacro(name, macro) {
    if (this.parent) {
      this.parent.defMacro(name, macro);
    } else {
      this.macros[name] = macro;
    }
  }

  /** @param {string} name @returns {any} */
  lookupMacro(name) {
    if (name in this.macros) return this.macros[name];
    if (this.parent) return this.parent.lookupMacro(name);
    return null;
  }

  /** @returns {Env} */
  clone() {
    return new Env(this);
  }
}

module.exports = { Env };
