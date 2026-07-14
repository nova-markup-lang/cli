/** @param {{ caption?: string, headers?: string[], rows?: string[][], data?: string[][] }} table @param {import("./render-output").OutputBuffer} out @param {number} indent */
export function renderTable(table: {
    caption?: string;
    headers?: string[];
    rows?: string[][];
    data?: string[][];
}, indent: number, out: import("./render-output").OutputBuffer): void;
