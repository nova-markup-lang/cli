export class ParseError extends Error {
    constructor(msg: any, tok: any, source?: string);
}
export class StringPool {
    _map: Map<any, any>;
    _strings: any[];
    dup(s: any): any;
}
