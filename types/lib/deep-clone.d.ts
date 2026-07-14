/**
 * Deep clone a value supporting objects, arrays, Date, RegExp, Map, Set, and circular references.
 * @param {any} value
 * @param {WeakMap<any, any>} [seen]
 * @returns {any}
 */
export function deepClone(value: any, seen?: WeakMap<any, any>): any;
