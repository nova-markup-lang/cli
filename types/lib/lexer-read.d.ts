export class LexerError extends Error {
    constructor(msg: any, line: any, col: any, source?: string);
}
export const ESCAPE_MAP: {
    n: string;
    t: string;
    r: string;
    '"': string;
    "'": string;
    "\\": string;
    "#": string;
    $: string;
};
export function skipComment(): void;
export function readStringInterp(quote: any): void;
export function readNumber(): any;
export function readIdent(): any;
export function readText(): any;
export function handleIndent(): void;
