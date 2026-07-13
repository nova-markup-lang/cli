// @ts-check
const { NodeTag, makeNode } = require("./types");
const { deepClone } = require("./deep-clone");

/**
 * @param {{ tag: string, data: any }} node
 * @param {string} blockParamName
 * @param {any[]} callChildren
 */
function replaceBlockParamRef(node, blockParamName, callChildren) {
  if (!node || !node.data) return;
  if (node.tag === NodeTag.block && node.data.name === blockParamName) {
    return;
  }
  if (node.data.children) {
    const newChildren = [];
    for (const child of node.data.children) {
      if (child.tag === NodeTag.block && child.data && child.data.name === blockParamName) {
        for (const cc of callChildren) {
          newChildren.push(deepClone(cc));
        }
      } else {
        replaceBlockParamRef(child, blockParamName, callChildren);
        newChildren.push(child);
      }
    }
    node.data.children = newChildren;
  }
  if (node.data.inline_content) {
    const newInline = [];
    for (const child of node.data.inline_content) {
      if (child.tag === NodeTag.block && child.data && child.data.name === blockParamName) {
        for (const cc of callChildren) {
          newInline.push(deepClone(cc));
        }
      } else {
        replaceBlockParamRef(child, blockParamName, callChildren);
        newInline.push(child);
      }
    }
    node.data.inline_content = newInline;
  }
  return node;
}

/**
 * @param {import("./interpreter").Interpreter} interp
 * @param {{ name: string, params: string[], kwargs: { [key: string]: string }, hasBlockParam: boolean, blockParamName: string, body: any[] }} macro
 * @param {{ name: string, attrs: any, inline_content: any[], children: any[] }} call
 * @param {import("./env").Env} env
 * @returns {any}
 */
function expandMacro(interp, macro, call, env) {
  const childEnv = env.clone();

  let argIdx = 0;
  for (const paramName of macro.params) {
    let paramVal = "";
    if (argIdx < call.inline_content.length) {
      const argNode = call.inline_content[argIdx];
      if (argNode.tag === NodeTag.text) {
        paramVal = argNode.data.value;
      }
    } else if (call.attrs[String(argIdx)] != null) {
      paramVal = call.attrs[String(argIdx)];
    } else if (call.attrs[paramName] != null) {
      paramVal = call.attrs[paramName];
    }
    childEnv.set(paramName, paramVal);
    argIdx++;
  }

  for (const [kwName, defaultVal] of Object.entries(macro.kwargs)) {
    const callVal = call.attrs[kwName] || defaultVal;
    childEnv.set(kwName, callVal);
  }

  const evaledBody = [];
  for (const bodyNode of macro.body) {
    if (
      bodyNode.tag === NodeTag.block &&
      bodyNode.data.name === macro.blockParamName &&
      macro.hasBlockParam
    ) {
      for (const callChild of call.children) {
        const evaled = interp.evalNode(callChild, childEnv);
        if (evaled != null) evaledBody.push(evaled);
      }
    } else if (bodyNode.tag === NodeTag.block && bodyNode.data.name === "code") {
      const result = interp.execCodeBlock(bodyNode.data, childEnv);
      if (result != null) evaledBody.push(result);
    } else {
      const node = macro.hasBlockParam ? deepClone(bodyNode) : bodyNode;
      if (macro.hasBlockParam && macro.blockParamName) {
        replaceBlockParamRef(node, macro.blockParamName, call.children);
      }
      const evaled = interp.evalNode(node, childEnv);
      if (evaled != null) evaledBody.push(evaled);
    }
  }

  if (evaledBody.length === 1) {
    return evaledBody[0];
  }
  return makeNode(NodeTag.block, {
    name: macro.name,
    attrs: {},
    inline_content: [],
    children: evaledBody,
  });
}

module.exports = { expandMacro, replaceBlockParamRef };
