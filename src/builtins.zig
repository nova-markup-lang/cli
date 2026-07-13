const std = @import("std");
const types = @import("types.zig");
const Node = types.Node;

/// Built-in sugar functions evaluated at compile time.
/// Returns a text node with the result, or null if the name is not a built-in.
pub fn evalBuiltin(name: []const u8, allocator: std.mem.Allocator, args: []const []const u8) !?Node {
    const builtin = getBuiltin(name) orelse return null;
    return try builtin.handler(allocator, args);
}

const Handler = *const fn (allocator: std.mem.Allocator, args: []const []const u8) anyerror!Node;

const Builtin = struct {
    name: []const u8,
    min_args: usize,
    max_args: usize,
    handler: Handler,
};

fn textNode(allocator: std.mem.Allocator, value: []const u8) !Node {
    const v = try allocator.dupe(u8, value);
    return Node.init(.text, .{ .text = .{ .value = v } });
}

fn boolNode(allocator: std.mem.Allocator, val: bool) !Node {
    return textNode(allocator, if (val) "true" else "false");
}

fn argOr(args: []const []const u8, idx: usize, default: []const u8) []const u8 {
    if (idx < args.len) return args[idx];
    return default;
}

// ---- Boolean / Logic ----

fn handleAnd(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const a = argOr(args, 0, "true");
    const b = argOr(args, 1, "true");
    return textNode(allocator, try std.fmt.allocPrint(allocator, "{s} && {s}", .{ a, b }));
}

fn handleOr(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const a = argOr(args, 0, "false");
    const b = argOr(args, 1, "false");
    return textNode(allocator, try std.fmt.allocPrint(allocator, "{s} || {s}", .{ a, b }));
}

fn handleNot(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const a = argOr(args, 0, "true");
    return textNode(allocator, try std.fmt.allocPrint(allocator, "!{s}", .{ a }));
}

// ---- Comparisons ----

fn handleEq(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const a = argOr(args, 0, "");
    const b = argOr(args, 1, "");
    return textNode(allocator, try std.fmt.allocPrint(allocator, "{s} === {s}", .{ a, b }));
}

fn handleNeq(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const a = argOr(args, 0, "");
    const b = argOr(args, 1, "");
    return textNode(allocator, try std.fmt.allocPrint(allocator, "{s} !== {s}", .{ a, b }));
}

fn handleGt(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const a = argOr(args, 0, "0");
    const b = argOr(args, 1, "0");
    return textNode(allocator, try std.fmt.allocPrint(allocator, "{s} > {s}", .{ a, b }));
}

fn handleLt(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const a = argOr(args, 0, "0");
    const b = argOr(args, 1, "0");
    return textNode(allocator, try std.fmt.allocPrint(allocator, "{s} < {s}", .{ a, b }));
}

fn handleGte(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const a = argOr(args, 0, "0");
    const b = argOr(args, 1, "0");
    return textNode(allocator, try std.fmt.allocPrint(allocator, "{s} >= {s}", .{ a, b }));
}

fn handleLte(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const a = argOr(args, 0, "0");
    const b = argOr(args, 1, "0");
    return textNode(allocator, try std.fmt.allocPrint(allocator, "{s} <= {s}", .{ a, b }));
}

fn handleBetween(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const v = argOr(args, 0, "0");
    const lo = argOr(args, 1, "0");
    const hi = argOr(args, 2, "0");
    return textNode(allocator, try std.fmt.allocPrint(allocator, "{s} >= {s} && {s} <= {s}", .{ v, lo, v, hi }));
}

// ---- Null handling ----

fn handleNil(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const a = argOr(args, 0, "null");
    return textNode(allocator, try std.fmt.allocPrint(allocator, "{s} === null || {s} === undefined", .{ a, a }));
}

fn handlePresent(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const a = argOr(args, 0, "null");
    return textNode(allocator, try std.fmt.allocPrint(
        allocator,
        "{s} !== null && {s} !== undefined && {s} !== \"\"",
        .{ a, a, a },
    ));
}

fn handleBlank(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const a = argOr(args, 0, "null");
    return textNode(allocator, try std.fmt.allocPrint(
        allocator,
        "{s} === null || {s} === undefined || {s} === \"\"",
        .{ a, a, a },
    ));
}

fn handleTruthy(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const a = argOr(args, 0, "false");
    return textNode(allocator, try std.fmt.allocPrint(allocator, "!!{s}", .{a}));
}

fn handleFalsy(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const a = argOr(args, 0, "true");
    return textNode(allocator, try std.fmt.allocPrint(allocator, "!{s}", .{a}));
}

fn handleCoalesce(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    if (args.len == 0) return textNode(allocator, "null");
    var buf: []u8 = try allocator.alloc(u8, 0);
    for (args, 0..) |arg, i| {
        const prev = buf;
        buf = try std.fmt.allocPrint(allocator, "{s}{s} ?? {s}", .{ prev, if (i > 0) "" else "", arg });
        allocator.free(prev);
    }
    return textNode(allocator, buf);
}

// ---- Math sugar ----

fn handleInc(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const n = argOr(args, 0, "0");
    return textNode(allocator, try std.fmt.allocPrint(allocator, "Number({s}) + 1", .{n}));
}

fn handleDec(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const n = argOr(args, 0, "0");
    return textNode(allocator, try std.fmt.allocPrint(allocator, "Number({s}) - 1", .{n}));
}

fn handlePlus(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const a = argOr(args, 0, "0");
    const b = argOr(args, 1, "0");
    return textNode(allocator, try std.fmt.allocPrint(allocator, "Number({s}) + Number({s})", .{ a, b }));
}

fn handleMinus(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const a = argOr(args, 0, "0");
    const b = argOr(args, 1, "0");
    return textNode(allocator, try std.fmt.allocPrint(allocator, "Number({s}) - Number({s})", .{ a, b }));
}

fn handleTimes(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const a = argOr(args, 0, "1");
    const b = argOr(args, 1, "1");
    return textNode(allocator, try std.fmt.allocPrint(allocator, "Number({s}) * Number({s})", .{ a, b }));
}

fn handleDiv(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const a = argOr(args, 0, "1");
    const b = argOr(args, 1, "1");
    return textNode(allocator, try std.fmt.allocPrint(allocator, "Number({s}) / Number({s})", .{ a, b }));
}

// ---- Access ----

fn handleGet(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const obj = argOr(args, 0, "{}");
    const key = argOr(args, 1, "\"\"");
    const default = argOr(args, 2, "null");
    return textNode(allocator, try std.fmt.allocPrint(allocator, "{s}?.[{s}] ?? {s}", .{ obj, key, default }));
}

fn handleHas(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const key = argOr(args, 0, "");
    const obj = argOr(args, 1, "{}");
    return textNode(allocator, try std.fmt.allocPrint(allocator, "{s} in {s}", .{ key, obj }));
}

fn handleLen(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const val = argOr(args, 0, "\"\"");
    return textNode(allocator, try std.fmt.allocPrint(allocator, "{s}.length", .{val}));
}

// ---- Type ----

fn handleTypeOf(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const val = argOr(args, 0, "null");
    return textNode(allocator, try std.fmt.allocPrint(allocator, "typeof {s}", .{val}));
}

fn handleInstanceOf(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const val = argOr(args, 0, "null");
    const class = argOr(args, 1, "Object");
    return textNode(allocator, try std.fmt.allocPrint(allocator, "{s} instanceof {s}", .{ val, class }));
}

// ---- String sugar ----

fn handleInspect(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const val = argOr(args, 0, "null");
    return textNode(allocator, try std.fmt.allocPrint(allocator, "JSON.stringify({s}, null, 2)", .{val}));
}

fn handlePluralize(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const count = argOr(args, 0, "0");
    const singular = argOr(args, 1, "");
    const plural = argOr(args, 2, "");
    if (plural.len > 0) {
        return textNode(allocator, try std.fmt.allocPrint(allocator, "Number({s}) === 1 ? \"{s}\" : \"{s}\"", .{ count, singular, plural }));
    }
    return textNode(allocator, try std.fmt.allocPrint(allocator, "Number({s}) === 1 ? \"{s}\" : \"{s}s\"", .{ count, singular, singular }));
}

fn handleYesno(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const val = argOr(args, 0, "true");
    const yes = argOr(args, 1, "Yes");
    const no = argOr(args, 2, "No");
    return textNode(allocator, try std.fmt.allocPrint(allocator, "{s} ? \"{s}\" : \"{s}\"", .{ val, yes, no }));
}

fn handleToggle(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const val = argOr(args, 0, "false");
    return textNode(allocator, try std.fmt.allocPrint(allocator, "!{s}", .{val}));
}

fn handleOrdinal(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const n = argOr(args, 0, "0");
    return textNode(allocator, try std.fmt.allocPrint(
        allocator,
        "(() => {{ const s = [\"th\",\"st\",\"nd\",\"rd\"]; const v = Number({s}) % 100; return Number({s}) + (s[(v-20)%10] || s[v] || s[0]); }})()",
        .{ n, n },
    ));
}

fn handleDefault(allocator: std.mem.Allocator, args: []const []const u8) !Node {
    const val = argOr(args, 0, "null");
    const def = argOr(args, 1, "null");
    return textNode(allocator, try std.fmt.allocPrint(allocator, "{s} ?? {s}", .{ val, def }));
}

// ---- Register ----

const BUILTINS = [_]Builtin{
    .{ .name = "and",       .min_args = 2, .max_args = 2, .handler = handleAnd },
    .{ .name = "or",        .min_args = 2, .max_args = 2, .handler = handleOr },
    .{ .name = "not",       .min_args = 1, .max_args = 1, .handler = handleNot },
    .{ .name = "eq",        .min_args = 2, .max_args = 2, .handler = handleEq },
    .{ .name = "neq",       .min_args = 2, .max_args = 2, .handler = handleNeq },
    .{ .name = "gt",        .min_args = 2, .max_args = 2, .handler = handleGt },
    .{ .name = "lt",        .min_args = 2, .max_args = 2, .handler = handleLt },
    .{ .name = "gte",       .min_args = 2, .max_args = 2, .handler = handleGte },
    .{ .name = "lte",       .min_args = 2, .max_args = 2, .handler = handleLte },
    .{ .name = "between",   .min_args = 3, .max_args = 3, .handler = handleBetween },
    .{ .name = "nil",       .min_args = 1, .max_args = 1, .handler = handleNil },
    .{ .name = "present",   .min_args = 1, .max_args = 1, .handler = handlePresent },
    .{ .name = "blank",     .min_args = 1, .max_args = 1, .handler = handleBlank },
    .{ .name = "truthy",    .min_args = 1, .max_args = 1, .handler = handleTruthy },
    .{ .name = "falsy",     .min_args = 1, .max_args = 1, .handler = handleFalsy },
    .{ .name = "coalesce",  .min_args = 1, .max_args = 10, .handler = handleCoalesce },
    .{ .name = "inc",       .min_args = 1, .max_args = 1, .handler = handleInc },
    .{ .name = "dec",       .min_args = 1, .max_args = 1, .handler = handleDec },
    .{ .name = "add",       .min_args = 2, .max_args = 2, .handler = handlePlus },
    .{ .name = "sub",       .min_args = 2, .max_args = 2, .handler = handleMinus },
    .{ .name = "mul",       .min_args = 2, .max_args = 2, .handler = handleTimes },
    .{ .name = "div",       .min_args = 2, .max_args = 2, .handler = handleDiv },
    .{ .name = "get",       .min_args = 2, .max_args = 3, .handler = handleGet },
    .{ .name = "has",       .min_args = 2, .max_args = 2, .handler = handleHas },
    .{ .name = "len",       .min_args = 1, .max_args = 1, .handler = handleLen },
    .{ .name = "typeof",    .min_args = 1, .max_args = 1, .handler = handleTypeOf },
    .{ .name = "instance-of", .min_args = 2, .max_args = 2, .handler = handleInstanceOf },
    .{ .name = "inspect",   .min_args = 1, .max_args = 1, .handler = handleInspect },
    .{ .name = "pluralize", .min_args = 2, .max_args = 3, .handler = handlePluralize },
    .{ .name = "yesno",     .min_args = 1, .max_args = 3, .handler = handleYesno },
    .{ .name = "toggle",    .min_args = 1, .max_args = 1, .handler = handleToggle },
    .{ .name = "ordinal",   .min_args = 1, .max_args = 1, .handler = handleOrdinal },
    .{ .name = "default",   .min_args = 2, .max_args = 2, .handler = handleDefault },
};

fn getBuiltin(name: []const u8) ?Builtin {
    for (BUILTINS) |b| {
        if (std.mem.eql(u8, b.name, name)) return b;
    }
    return null;
}

/// Get all built-in names for registration.
pub fn builtinNames() []const struct { name: []const u8 } {
    return @ptrCast(&BUILTINS);
}
