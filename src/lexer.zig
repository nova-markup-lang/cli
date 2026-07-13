const std = @import("std");
const types = @import("types.zig");
const TokenType = types.TokenType;
const Token = types.Token;

const ESCAPE_MAP = std.ComptimeStringMap(u8, .{
    .{ "n", '\n' }, .{ "t", '\t' }, .{ "r", '\r' },
    .{ "\"", '"' }, .{ "'", '\'' }, .{ "\\", '\\' },
    .{ "#", '#' }, .{ "$", '$' },
});

const INDENT_WIDTH: u32 = 2;

pub const Lexer = struct {
    allocator: std.mem.Allocator,
    source: []const u8,
    pos: u32,
    line: u32,
    col: u32,
    tokens: std.ArrayList(Token),
    indent_stack: std.ArrayList(u32),
    line_start: bool,

    pub fn init(allocator: std.mem.Allocator, source: []const u8) Lexer {
        var stack = std.ArrayList(u32).init(allocator);
        stack.append(0) catch {};
        return .{
            .allocator = allocator,
            .source = source,
            .pos = 0,
            .line = 1,
            .col = 1,
            .tokens = std.ArrayList(Token).init(allocator),
            .indent_stack = stack,
            .line_start = true,
        };
    }

    pub fn deinit(self: *Lexer) void {
        self.tokens.deinit();
        self.indent_stack.deinit();
    }

    pub fn getTokens(self: *Lexer) !std.ArrayList(Token) {
        try self.tokenize();
        return self.tokens;
    }

    fn peek(self: *Lexer, offset: u32) u8 {
        const idx = self.pos + offset;
        return if (idx < self.source.len) self.source[idx] else 0;
    }

    fn advance(self: *Lexer) u8 {
        const ch = self.source[self.pos];
        self.pos += 1;
        if (ch == '\n') {
            self.line += 1;
            self.col = 1;
        } else {
            self.col += 1;
        }
        return ch;
    }

    fn syntaxError(self: *Lexer, msg: []const u8) !void {
        std.debug.print("SyntaxError: {s} at line {}, col {}\n", .{ msg, self.line, self.col });
        return error.SyntaxError;
    }

    fn emit(self: *Lexer, token_type: TokenType, value: []const u8) !void {
        try self.tokens.append(.{
            .type = token_type,
            .value = value,
            .line = self.line,
            .col = self.col,
        });
    }

    fn skipComment(self: *Lexer) !void {
        if (self.peek(0) != '/') return;
        self.pos += 1;
        if (self.peek(0) == '/') {
            self.pos += 1;
            while (self.pos < self.source.len and self.source[self.pos] != '\n') {
                self.pos += 1;
            }
        } else if (self.peek(0) == '*') {
            self.pos += 1;
            var depth: u32 = 1;
            while (depth > 0 and self.pos < self.source.len) {
                if (self.peek(0) == '/' and self.peek(1) == '*') {
                    self.pos += 2;
                    depth += 1;
                } else if (self.peek(0) == '*' and self.peek(1) == '/') {
                    self.pos += 2;
                    depth -= 1;
                } else {
                    self.pos += 1;
                }
            }
        } else {
            self.pos -= 1;
        }
    }

    fn readString(self: *Lexer, quote: u8) ![]const u8 {
        var buf = std.ArrayList(u8).init(self.allocator);
        defer buf.deinit();
        while (self.pos < self.source.len) {
            const ch = self.advance();
            if (ch == '\\') {
                if (self.pos < self.source.len) {
                    const next = self.advance();
                    const escaped = ESCAPE_MAP.get(&.{next});
                    try buf.append('\\');
                    if (escaped) |e| try buf.append(e) else try buf.append(next);
                }
            } else if (ch == '#' and self.peek(0) == '{') {
                return buf.toOwnedSlice();
            } else if (ch == quote) {
                return buf.toOwnedSlice();
            } else {
                try buf.append(ch);
            }
        }
        return error.UnterminatedString;
    }

    fn readStringInterp(self: *Lexer, quote: u8) !void {
        while (true) {
            var buf = std.ArrayList(u8).init(self.allocator);
            defer buf.deinit();
            var has_content = false;
            while (self.pos < self.source.len) {
                const ch = self.advance();
                if (ch == '\\') {
                    if (self.pos < self.source.len) {
                        const next = self.advance();
                        const escaped = ESCAPE_MAP.get(&.{next});
                        try buf.append('\\');
                        if (escaped) |e| try buf.append(e) else try buf.append(next);
                        has_content = true;
                    }
                } else if (ch == '#' and self.peek(0) == '{') {
                    self.pos += 1;
                    if (has_content or buf.items.len > 0) {
                        try self.emit(.string, try buf.toOwnedSlice());
                    }
                    var depth: u32 = 1;
                    const start = self.pos;
                    while (self.pos < self.source.len and depth > 0) {
                        const c = self.source[self.pos];
                        self.pos += 1;
                        if (c == '{') {
                            depth += 1;
                        } else if (c == '}') {
                            depth -= 1;
                        }
                    }
                    try self.emit(.interp_start, self.source[start .. self.pos - 1]);
                    break;
                } else if (ch == quote) {
                    if (has_content or buf.items.len > 0) {
                        try self.emit(.string, buf.items);
                    }
                    return;
                } else {
                    try buf.append(ch);
                    has_content = true;
                }
            } else {
                return;
            }
        }
    }

    fn readNumber(self: *Lexer) ![]const u8 {
        const start = self.pos;
        if (self.peek(0) == '+' or self.peek(0) == '-') {
            self.pos += 1;
        }
        if (self.peek(0) == '0' and (self.peek(1) == 'x' or self.peek(1) == 'X')) {
            self.pos += 2;
            while (self.pos < self.source.len and std.ascii.isHexDigit(self.source[self.pos])) {
                self.pos += 1;
            }
            return self.source[start..self.pos];
        }
        while (self.pos < self.source.len and (std.ascii.isDigit(self.source[self.pos]) or self.source[self.pos] == '.')) {
            self.pos += 1;
        }
        if (self.pos < self.source.len and (self.source[self.pos] == 'e' or self.source[self.pos] == 'E')) {
            self.pos += 1;
            if (self.pos < self.source.len and (self.source[self.pos] == '+' or self.source[self.pos] == '-')) {
                self.pos += 1;
            }
            while (self.pos < self.source.len and std.ascii.isDigit(self.source[self.pos])) {
                self.pos += 1;
            }
        }
        return self.source[start..self.pos];
    }

    fn readIdent(self: *Lexer) []const u8 {
        const start = self.pos;
        while (self.pos < self.source.len) {
            const ch = self.source[self.pos];
            if (std.ascii.isAlphanumeric(ch) or ch == '_' or ch == '-') {
                self.pos += 1;
            } else {
                break;
            }
        }
        return self.source[start..self.pos];
    }

    fn readText(self: *Lexer) []const u8 {
        const start = self.pos;
        while (self.pos < self.source.len) {
            const ch = self.source[self.pos];
            const next = if (self.pos + 1 < self.source.len) self.source[self.pos + 1] else 0;
            if (ch == '@' or ch == '{' or ch == '}' or ch == '$' or ch == '\n' or ch == '"' or ch == '\'') break;
            if (ch == '/' and (next == '/' or next == '*')) break;
            if (ch == '#' and next == '{') break;
            self.pos += 1;
        }
        return self.source[start..self.pos];
    }

    fn handleIndent(self: *Lexer) !void {
        var count: u32 = 0;
        while (self.pos < self.source.len and self.source[self.pos] == ' ') {
            self.pos += 1;
            count += 1;
        }
        while (self.pos < self.source.len and self.source[self.pos] == '\t') {
            self.pos += 1;
            count += INDENT_WIDTH;
        }
        if (self.pos >= self.source.len) return;
        if (self.source[self.pos] == '\n') return;
        if (self.source[self.pos] == '#') return;

        const top = self.indent_stack.getLast();
        if (count > top) {
            try self.indent_stack.append(count);
            try self.emit(.indent, "");
        } else if (count < top) {
            while (self.indent_stack.items.len > 0 and count < self.indent_stack.getLast()) {
                _ = self.indent_stack.pop();
                try self.emit(.dedent, "");
            }
            if (self.indent_stack.items.len > 0 and count != self.indent_stack.getLast()) {
                return self.syntaxError("Inconsistent indentation");
            }
        }
    }

    fn tokenize(self: *Lexer) !void {
        while (self.pos < self.source.len) {
            if (self.line_start) {
                self.line_start = false;
                try self.handleIndent();
                if (self.pos >= self.source.len) break;
            }

            const ch = self.peek(0);

            if (ch == '\n') {
                self.pos += 1;
                self.line += 1;
                self.col = 1;
                self.line_start = true;
                try self.emit(.newline, "");
                continue;
            }

            if (ch == '/' and (self.peek(1) == '/' or self.peek(1) == '*')) {
                try self.skipComment();
                continue;
            }

            if (ch == ' ' or ch == '\t') {
                self.pos += 1;
                self.col += 1;
                continue;
            }

            if (ch == '$') {
                if (self.peek(1) == '$') {
                    self.pos += 2;
                    const start = self.pos;
                    while (self.pos < self.source.len) {
                        if (self.peek(0) == '$' and self.peek(1) == '$') {
                            try self.emit(.math_display, self.source[start..self.pos]);
                            self.pos += 2;
                            break;
                        }
                        self.pos += 1;
                    } else {
                        return self.syntaxError("Unterminated display math");
                    }
                } else {
                    self.pos += 1;
                    const start = self.pos;
                    while (self.pos < self.source.len and self.source[self.pos] != '$') {
                        self.pos += 1;
                    }
                    if (self.pos >= self.source.len) return self.syntaxError("Unterminated inline math");
                    try self.emit(.math_inline, self.source[start..self.pos]);
                    self.pos += 1;
                }
                continue;
            }

            if (ch == '@') {
                self.pos += 1;
                try self.emit(.at, "");
                continue;
            }

            if (ch == '#') {
                if (self.peek(1) == '{') {
                    self.pos += 2;
                    var depth: u32 = 1;
                    const start = self.pos;
                    while (self.pos < self.source.len and depth > 0) {
                        const c = self.source[self.pos];
                        self.pos += 1;
                        if (c == '{') {
                            depth += 1;
                        } else if (c == '}') {
                            depth -= 1;
                        }
                    }
                    try self.emit(.interp_start, self.source[start .. self.pos - 1]);
                    continue;
                }
            }

            if (ch == '"' or ch == '\'') {
                self.pos += 1;
                try self.readStringInterp(ch);
                continue;
            }

            if (ch == '(') { self.pos += 1; try self.emit(.lparen, ""); continue; }
            if (ch == ')') { self.pos += 1; try self.emit(.rparen, ""); continue; }
            if (ch == '{') { self.pos += 1; try self.emit(.lbrace, ""); continue; }
            if (ch == '}') { self.pos += 1; try self.emit(.rbrace, ""); continue; }
            if (ch == '[') { self.pos += 1; try self.emit(.lbracket, ""); continue; }
            if (ch == ']') { self.pos += 1; try self.emit(.rbracket, ""); continue; }
            if (ch == ':') { self.pos += 1; try self.emit(.colon, ":"); continue; }
            if (ch == ',') { self.pos += 1; try self.emit(.comma, ""); continue; }
            if (ch == '-') { self.pos += 1; try self.emit(.dash, ""); continue; }
            if (ch == '*') { self.pos += 1; try self.emit(.star, ""); continue; }
            if (ch == '+') { self.pos += 1; try self.emit(.plus, ""); continue; }
            if (ch == '|') { self.pos += 1; try self.emit(.pipe, ""); continue; }
            if (ch == '=') { self.pos += 1; try self.emit(.equals, ""); continue; }
            if (ch == '.') { self.pos += 1; try self.emit(.dot, ""); continue; }
            if (ch == '?') { self.pos += 1; try self.emit(.question, ""); continue; }
            if (ch == '<') { self.pos += 1; try self.emit(.lt, ""); continue; }
            if (ch == '>') { self.pos += 1; try self.emit(.gt, ""); continue; }

            if (std.ascii.isDigit(ch) or ((ch == '+' or ch == '-') and self.peek(1) != 0 and std.ascii.isDigit(self.peek(1)))) {
                const num = try self.readNumber();
                try self.emit(.number, num);
                continue;
            }

            if (std.ascii.isAlpha(ch) or ch == '_') {
                const ident = self.readIdent();
                if (std.mem.eql(u8, ident, "true") or std.mem.eql(u8, ident, "false")) {
                    try self.emit(.bool, ident);
                } else if (std.mem.eql(u8, ident, "null")) {
                    try self.emit(.null, ident);
                } else {
                    try self.emit(.ident, ident);
                }
                continue;
            }

            const text = self.readText();
            if (text.len > 0) {
                try self.emit(.text, text);
                continue;
            }

            if (ch == '\r') { self.pos += 1; continue; }
            self.pos += 1;
        }

        while (self.indent_stack.items.len > 1) {
            _ = self.indent_stack.pop();
            try self.emit(.dedent, "");
        }
        try self.emit(.eof, "");
    }
};
