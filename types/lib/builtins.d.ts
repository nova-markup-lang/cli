/** @param {string} name @param {string[]} args @returns {{ tag: string, data: { value: string } }|null} */
export function evalBuiltin(name: string, args: string[]): {
    tag: string;
    data: {
        value: string;
    };
} | null;
