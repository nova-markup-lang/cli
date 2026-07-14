export class InterpreterError extends Error {
    constructor(msg: any, line: any, col: any);
}
export function resolveInterpolations(str: any, env: any, evalExpr: any): any;
export function resolveModulePath(modulePath: any, baseDir: any): string;
