const std = @import("std");
const types = @import("types.zig");
const Node = types.Node;
const AstPool = types.AstPool;

pub const Renderer = struct {
    allocator: std.mem.Allocator,
    result: std.ArrayList(u8),
    indent_level: u32,

    pub fn init(allocator: std.mem.Allocator) Renderer {
    return .{
        .allocator = allocator,
        .result = std.ArrayList(u8).init(allocator),
        .indent_level = 0,
    };
}

pub fn deinit(self: *Renderer) void {
    self.result.deinit();
}

pub fn render(self: *Renderer, doc: Node) ![]const u8 {
    try self.emitRaw("<!DOCTYPE html>");
    try self.emitRaw("<html lang=\"zh-CN\">");
    try self.emitRaw("<head>");
    try self.emitRaw("<meta charset=\"UTF-8\">");
    try self.emitRaw("<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">");

    var title: []const u8 = "Nova Document";
    if (doc.tag == .document) {
        if (doc.data.document.meta.get("title")) |t| title = t;
    }
    try self.emitLine("<title>");
    try self.result.appendSlice(title);
    try self.emitLine("</title>");

    try self.emitRaw("<style>");
    try self.emitRaw(DEFAULT_STYLES);
    try self.emitRaw("</style>");
    try self.emitRaw("<script>");
    try self.emitRaw("MathJax = {tex: {inlineMath: [['$','$'],['\\\\(','\\\\)']],displayMath:[['$$','$$'],['\\\\[','\\\\]']]},svg:{fontCache:'global'}};");
    try self.emitRaw("</script>");
    try self.emitRaw("<script src=\"https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-svg.js\" async></script>");
    try self.emitRaw("</head>");
    try self.emitRaw("<body>");
    try self.emitLine("<div class=\"nova-document\">");

    if (doc.tag == .document) {
        if (doc.data.document.meta.count() > 0) {
            try self.emitIndent(1);
            try self.emitLine("<div class=\"nova-meta\">");
            var it = doc.data.document.meta.iterator();
            while (it.next()) |entry| {
                try self.emitIndent(2);
                try self.result.appendSlice("<span class=\"nova-meta-key\">");
                try self.result.appendSlice(try self.escape(entry.key_ptr.*));
                try self.result.appendSlice("</span>: <span class=\"nova-meta-val\">");
                try self.result.appendSlice(try self.escape(entry.value_ptr.*));
                try self.emitLine("</span>");
            }
            try self.emitIndent(1);
            try self.emitLine("</div>");
        }
        for (doc.data.document.children.items) |child| {
            try self.renderNode(child, 1);
        }
    }

    try self.emitLine("</div>");
    try self.emitRaw("</body>");
    try self.emitRaw("</html>");
    return self.result.items;
}

fn renderNode(self: *Renderer, node: Node, indent: u32) !void {
    switch (node.tag) {
        .block => try self.renderBlock(&node.data.block, indent),
        .inline_block => {
            const html = try self.renderInline(&node.data.inline_block);
            try self.result.appendSlice(html);
        },
        .text => try self.result.appendSlice(try self.escape(node.data.text.value)),
        .math_inline => {
            try self.emitIndent(indent);
            try self.result.appendSlice("<span class=\"math\">\\(");
            try self.result.appendSlice(try self.escape(node.data.math_inline.source));
            try self.result.appendSlice("\\)</span>");
        },
        .math_display => {
            try self.emitIndent(indent);
            try self.result.appendSlice("<div class=\"math-display\">\\[");
            try self.result.appendSlice(try self.escape(node.data.math_display.source));
            try self.result.appendSlice("\\]</div>");
        },
        .interpolation => {
            try self.result.appendSlice("<code>#{");
            try self.result.appendSlice(try self.escape(node.data.interpolation.expression));
            try self.result.appendSlice("}</code>");
        },
        .list_block => try self.renderList(&node.data.list_block, indent),
        .table_block => try self.renderTable(&node.data.table_block, indent),
        .schema_def => try self.renderSchema(&node.data.schema_def),
        .service_def => try self.renderService(&node.data.service_def),
        .biblio_entry => try self.renderBiblioEntry(&node.data.biblio_entry),
        .if_block => {
            for (node.data.if_block.then_body.items) |c| try self.renderNode(c, indent);
        },
        .meta_block => {},
        .for_block => {
            for (node.data.for_block.body.items) |c| try self.renderNode(c, indent);
        },
        .macro_def => {},
        .document => {
            for (node.data.document.children.items) |c| try self.renderNode(c, indent);
        },
        else => {},
    }
}

fn renderBlock(self: *Renderer, block: *types.Block, indent: u32) !void {
    const name = block.name;

    if (std.mem.eql(u8, name, "page")) {
        for (block.children.items) |child| try self.renderNode(child, indent);
        return;
    }
    if (std.mem.eql(u8, name, "else")) {
        for (block.children.items) |child| try self.renderNode(child, indent);
        return;
    }
    if (std.mem.eql(u8, name, "ul")) {
        try self.emitIndent(indent);
        try self.emitLine("<ul>");
        for (block.children.items) |child| {
            try self.emitIndent(indent + 1);
            try self.emitLine("<li>");
            try self.renderNode(child, indent + 2);
            try self.emitIndent(indent + 1);
            try self.emitLine("</li>");
        }
        try self.emitIndent(indent);
        try self.emitLine("</ul>");
        return;
    }
    if (std.mem.eql(u8, name, "ol")) {
        try self.emitIndent(indent);
        try self.emitLine("<ol>");
        for (block.children.items) |child| {
            try self.emitIndent(indent + 1);
            try self.emitLine("<li>");
            try self.renderNode(child, indent + 2);
            try self.emitIndent(indent + 1);
            try self.emitLine("</li>");
        }
        try self.emitIndent(indent);
        try self.emitLine("</ol>");
        return;
    }
    if (std.mem.eql(u8, name, "title")) {
        try self.emitIndent(indent);
        try self.result.appendSlice("<h1 class=\"nova-title\">");
        try self.renderInlineList(block.inline_content);
        try self.emitLine("</h1>");
        return;
    }
    if (std.mem.eql(u8, name, "header") or std.mem.eql(u8, name, "body")) {
        for (block.children.items) |child| try self.renderNode(child, indent);
        return;
    }
    if (std.mem.eql(u8, name, "abstract")) {
        try self.emitIndent(indent);
        try self.emitLine("<blockquote class=\"abstract\">");
        try self.emitIndent(indent + 1);
        try self.emitLine("<strong>摘要</strong>");
        for (block.children.items) |child| try self.renderNode(child, indent + 1);
        try self.emitIndent(indent);
        try self.emitLine("</blockquote>");
        return;
    }
    if (std.mem.eql(u8, name, "chapter") or std.mem.eql(u8, name, "section")) {
        const level: u8 = if (std.mem.eql(u8, name, "chapter")) 2 else 3;
        var tag_buf: [4]u8 = undefined;
        const tag = std.fmt.bufPrint(&tag_buf, "h{d}", .{level}) catch "h3";

        var title_text: []const u8 = "";
        for (block.children.items) |child| {
            if (child.tag == .block and std.mem.eql(u8, child.data.block.name, "title")) {
                title_text = try self.collectText(&child.data.block.inline_content);
            }
        }
        try self.emitIndent(indent);
        try self.result.appendSlice("<");
        try self.result.appendSlice(tag);
        if (block.attrs.get("id")) |sec_id| {
            try self.result.appendSlice(" id=\"");
            try self.result.appendSlice(try self.escape(sec_id));
            try self.result.appendByte('"');
        }
        try self.result.appendByte('>');
        try self.emitLine("");
        if (title_text.len > 0) {
            try self.emitIndent(indent + 1);
            try self.result.appendSlice(try self.escape(title_text));
            try self.emitLine("");
        }
        try self.emitIndent(indent);
        try self.result.appendSlice("</");
        try self.result.appendSlice(tag);
        try self.emitLine(">");
        for (block.children.items) |child| {
            if (child.tag == .block and std.mem.eql(u8, child.data.block.name, "title")) continue;
            try self.renderNode(child, indent);
        }
        return;
    }
    if (std.mem.eql(u8, name, "p") or std.mem.eql(u8, name, "para")) {
        try self.emitIndent(indent);
        try self.result.appendSlice("<p>");
        try self.renderInlineList(block.inline_content);
        try self.renderChildrenInline(block.children);
        try self.emitLine("</p>");
        return;
    }
    if (std.mem.eql(u8, name, "div")) {
        try self.emitIndent(indent);
        try self.emitLine("<div>");
        for (block.children.items) |child| try self.renderNode(child, indent + 1);
        try self.emitIndent(indent);
        try self.emitLine("</div>");
        return;
    }
    if (std.mem.eql(u8, name, "meta")) {
        try self.emitIndent(indent);
        try self.emitLine("<div class=\"nova-meta\">");
        var it = block.attrs.iterator();
        while (it.next()) |entry| {
            try self.emitIndent(indent + 1);
            try self.result.appendSlice("<span class=\"nova-meta-key\">");
            try self.result.appendSlice(try self.escape(entry.key_ptr.*));
            try self.result.appendSlice("</span>: <span class=\"nova-meta-val\">");
            try self.result.appendSlice(try self.escape(entry.value_ptr.*));
            try self.emitLine("</span>");
        }
        try self.emitIndent(indent);
        try self.emitLine("</div>");
        return;
    }
    if (std.mem.eql(u8, name, "config")) {
        try self.emitIndent(indent);
        try self.emitLine("<dl class=\"nova-config\">");
        var it = block.attrs.iterator();
        while (it.next()) |entry| {
            try self.emitIndent(indent + 1);
            try self.result.appendSlice("<dt>");
            try self.result.appendSlice(try self.escape(entry.key_ptr.*));
            try self.emitLine("</dt>");
            try self.emitIndent(indent + 1);
            try self.result.appendSlice("<dd>");
            try self.result.appendSlice(try self.escape(entry.value_ptr.*));
            try self.emitLine("</dd>");
        }
        try self.emitIndent(indent);
        try self.emitLine("</dl>");
        return;
    }
    if (std.mem.eql(u8, name, "note") or std.mem.eql(u8, name, "warn")) {
        try self.emitIndent(indent);
        try self.result.appendSlice("<blockquote class=\"");
        try self.result.appendSlice(name);
        try self.emitLine("\">");
        for (block.children.items) |child| try self.renderNode(child, indent + 1);
        try self.emitIndent(indent);
        try self.emitLine("</blockquote>");
        return;
    }
    if (std.mem.eql(u8, name, "bibliography")) {
        try self.emitIndent(indent);
        try self.emitLine("<hr>");
        try self.emitIndent(indent);
        try self.emitLine("<h2>参考文献</h2>");
        for (block.children.items) |child| {
            if (child.tag == .biblio_entry) try self.renderBiblioEntry(&child.data.biblio_entry);
        }
        return;
    }
    if (std.mem.eql(u8, name, "equation")) {
        var math_text = std.ArrayList(u8).init(self.allocator);
        defer math_text.deinit();
        for (block.inline_content.items) |c| {
            if (c.tag == .text) try math_text.appendSlice(c.data.text.value);
        }
        for (block.children.items) |c| {
            if (c.tag == .text) try math_text.appendSlice(c.data.text.value);
        }
        try self.emitIndent(indent);
        try self.result.appendSlice("<div class=\"math-display\">\\[");
        try self.result.appendSlice(try self.escape(math_text.items));
        try self.emitLine("\\]</div>");
        return;
    }
    if (std.mem.eql(u8, name, "img") or std.mem.eql(u8, name, "image")) {
        const src = block.attrs.get("src") orelse "";
        const alt = block.attrs.get("alt") orelse "image";
        try self.emitIndent(indent);
        try self.result.appendSlice("<img src=\"");
        try self.result.appendSlice(try self.escape(src));
        try self.result.appendSlice("\" alt=\"");
        try self.result.appendSlice(try self.escape(alt));
        try self.emitLine("\">");
        return;
    }

    try self.emitIndent(indent);
    try self.result.appendSlice("<div class=\"nova-");
    try self.result.appendSlice(name);
    try self.result.appendByte('"');
    if (block.attrs.count() > 0) {
        try self.result.appendByte('>');
    } else {
        try self.result.appendByte('>');
    }
    try self.emitLine("");
    for (block.children.items) |child| try self.renderNode(child, indent + 1);
    try self.emitIndent(indent);
    try self.emitLine("</div>");
}

fn renderInline(self: *Renderer, inl: *types.InlineBlock) ![]const u8 {
    var buf = std.ArrayList(u8).init(self.allocator);
    const name = inl.name;

    if (std.mem.eql(u8, name, "em")) {
        try buf.appendSlice("<em>");
        try buf.appendSlice(try self.renderInlineListText(inl.content));
        try buf.appendSlice("</em>");
    } else if (std.mem.eql(u8, name, "strong")) {
        try buf.appendSlice("<strong>");
        try buf.appendSlice(try self.renderInlineListText(inl.content));
        try buf.appendSlice("</strong>");
    } else if (std.mem.eql(u8, name, "code")) {
        try buf.appendSlice("<code>");
        try buf.appendSlice(try self.renderInlineListText(inl.content));
        try buf.appendSlice("</code>");
    } else if (std.mem.eql(u8, name, "a")) {
        const href = inl.attrs.get("href") orelse "";
        try buf.appendSlice("<a href=\"");
        try buf.appendSlice(try self.escape(href));
        try buf.appendSlice("\">");
        try buf.appendSlice(try self.renderInlineListText(inl.content));
        try buf.appendSlice("</a>");
    } else if (std.mem.eql(u8, name, "ref")) {
        const key = inl.attrs.get("key") orelse inl.attrs.get("id") orelse "";
        try buf.appendSlice("<span class=\"nova-ref\">[");
        try buf.appendSlice(try self.escape(key));
        try buf.appendSlice("]</span>");
    } else if (std.mem.eql(u8, name, "cite")) {
        const key = inl.attrs.get("key") orelse "";
        try buf.appendSlice("<span class=\"nova-cite\">[");
        try buf.appendSlice(try self.escape(key));
        try buf.appendSlice("]</span>");
    } else if (std.mem.eql(u8, name, "label")) {
        const key = inl.attrs.get("id") orelse inl.attrs.get("key") orelse "";
        try buf.appendSlice("<span id=\"");
        try buf.appendSlice(try self.escape(key));
        try buf.appendSlice("\" class=\"nova-label\"></span>");
    } else {
        const text = try self.renderInlineListText(inl.content);
        if (text.len > 0) {
            try buf.appendSlice("<span class=\"");
            try buf.appendSlice(try self.escape(name));
            try buf.appendSlice("\">");
            try buf.appendSlice(text);
            try buf.appendSlice("</span>");
        }
    }
    return try self.allocator.dupe(u8, buf.items);
}

fn renderInlineList(self: *Renderer, nodes: std.ArrayList(Node)) !void {
    for (nodes.items) |node| {
        switch (node.tag) {
        .text => try self.result.appendSlice(try self.escape(node.data.text.value)),
            .inline_block => {
                const html = try self.renderInline(&node.data.inline_block);
                try self.result.appendSlice(html);
            },
            .math_inline => {
                try self.result.appendSlice("<span class=\"math\">\\(");
            try self.result.appendSlice(try self.escape(node.data.math_inline.source));
                try self.result.appendSlice("\\)</span>");
            },
            .math_display => {
                try self.result.appendSlice("<div class=\"math-display\">\\[");
                try self.result.appendSlice(try self.escape(node.data.math_display.source));
                try self.result.appendSlice("\\]</div>");
            },
            .interpolation => try self.result.appendSlice(try self.escape(node.data.interpolation.expression)),
            else => {},
        }
    }
}

fn renderInlineListText(self: *Renderer, nodes: std.ArrayList(Node)) ![]const u8 {
    var buf = std.ArrayList(u8).init(self.allocator);
    for (nodes.items) |node| {
        switch (node.tag) {
            .text => try buf.appendSlice(try self.escape(node.data.text.value)),
            .inline_block => {
                const html = try self.renderInline(&node.data.inline_block);
                try buf.appendSlice(html);
            },
            .math_inline => {
                try buf.appendSlice("<span class=\"math\">\\(");
                try buf.appendSlice(try self.escape(node.data.math_inline.source));
                try buf.appendSlice("\\)</span>");
            },
            .interpolation => {
                try buf.appendSlice("<code>#{");
                try buf.appendSlice(try self.escape(node.data.interpolation.expression));
                try buf.appendSlice("}</code>");
            },
            else => {},
        }
    }
    return try self.allocator.dupe(u8, buf.items);
}

fn renderChildrenInline(self: *Renderer, children: std.ArrayList(Node)) !void {
    for (children.items) |child| {
        if (child.tag == .text) try self.result.appendSlice(try self.escape(child.data.text.value));
    }
}

fn collectText(self: *Renderer, nodes: *std.ArrayList(Node)) ![]const u8 {
    var buf = std.ArrayList(u8).init(self.allocator);
    for (nodes.items) |node| {
        switch (node.tag) {
            .text => try buf.appendSlice(node.data.text.value),
            .inline_block => {
                const sub = try self.collectText(&node.data.inline_block.content);
                try buf.appendSlice(sub);
            },
            else => {},
        }
    }
    return try self.allocator.dupe(u8, buf.items);
}

fn renderList(self: *Renderer, list: *types.ListBlock, indent: u32) !void {
    const tag = if (list.ordered) "ol" else "ul";
    try self.emitIndent(indent);
    try self.result.appendByte('<');
    try self.result.appendSlice(tag);
    try self.emitLine(">");
    for (list.items.items) |item| {
        try self.emitIndent(indent + 1);
        try self.emitLine("<li>");
        if (item.tag == .block) {
            for (item.data.block.children.items) |child| try self.renderNode(child, indent + 2);
            try self.renderInlineList(item.data.block.inline_content);
        } else {
            try self.renderNode(item, indent + 2);
        }
        try self.emitIndent(indent + 1);
        try self.emitLine("</li>");
    }
    try self.emitIndent(indent);
    try self.result.appendSlice("</");
    try self.result.appendSlice(tag);
    try self.emitLine(">");
}

fn renderTable(self: *Renderer, table: *types.TableBlock, indent: u32) !void {
    if (table.caption) |cap| {
        try self.emitIndent(indent);
        try self.result.appendSlice("<p><strong>");
        try self.result.appendSlice(try self.escape(cap));
        try self.emitLine("</strong></p>");
    }
    try self.emitIndent(indent);
    try self.emitLine("<table>");

    if (table.headers) |headers| {
        try self.emitIndent(indent + 1);
        try self.emitLine("<thead>");
        try self.emitIndent(indent + 2);
        try self.emitLine("<tr>");
        for (headers.items) |h| {
            try self.result.appendSlice("<th>");
            try self.result.appendSlice(try self.escape(h));
            try self.result.appendSlice("</th>");
        }
        try self.emitLine("");
        try self.emitIndent(indent + 2);
        try self.emitLine("</tr>");
        try self.emitIndent(indent + 1);
        try self.emitLine("</thead>");
    }

    if (table.rows.items.len > 0) {
        try self.emitIndent(indent + 1);
        try self.emitLine("<tbody>");
        for (table.rows.items) |row| {
            try self.emitIndent(indent + 2);
            try self.emitLine("<tr>");
            for (row.items) |cell| {
                try self.result.appendSlice("<td>");
                try self.result.appendSlice(try self.escape(cell));
                try self.result.appendSlice("</td>");
            }
            try self.emitLine("");
            try self.emitIndent(indent + 2);
            try self.emitLine("</tr>");
        }
        try self.emitIndent(indent + 1);
        try self.emitLine("</tbody>");
    }

    if (table.data) |data| {
        try self.emitIndent(indent + 1);
        try self.emitLine("<tbody>");
        for (data.items) |row| {
            try self.emitIndent(indent + 2);
            try self.emitLine("<tr>");
            for (row.items) |cell| {
                try self.result.appendSlice("<td>");
                try self.result.appendSlice(try self.escape(cell));
                try self.result.appendSlice("</td>");
            }
            try self.emitLine("");
            try self.emitIndent(indent + 2);
            try self.emitLine("</tr>");
        }
        try self.emitIndent(indent + 1);
        try self.emitLine("</tbody>");
    }

    try self.emitIndent(indent);
    try self.emitLine("</table>");
}

fn renderSchema(self: *Renderer, schema: *types.SchemaDef) !void {
    try self.emitLine("<div class=\"nova-schema\">");
    try self.result.appendSlice("<strong>schema</strong> ");
    try self.result.appendSlice(try self.escape(schema.name));
    try self.emitLine(" {");
    for (schema.fields.items) |field| {
        try self.result.appendSlice("  <span class=\"nova-field\">");
        try self.result.appendSlice(try self.escape(field.name));
        try self.result.appendSlice(": <span class=\"nova-type\">");
        try self.result.appendSlice(try self.escape(field.type_name));
        if (field.optional) try self.result.appendByte('?');
        try self.result.appendSlice("</span>");
        if (field.tag > 0) {
            try self.result.appendSlice(" <span class=\"nova-tag\">@");
            var buf: [16]u8 = undefined;
            const tag_str = std.fmt.bufPrint(&buf, "{}", .{field.tag}) catch "0";
            try self.result.appendSlice(tag_str);
            try self.result.appendSlice("</span>");
        }
        if (field.default) |d| {
            try self.result.appendSlice(" = ");
            try self.result.appendSlice(try self.escape(d));
        }
        try self.emitLine("</span>");
    }
    try self.emitLine("}");
    try self.emitLine("</div>");
}

fn renderService(self: *Renderer, service: *types.ServiceDef) !void {
    try self.emitLine("<div class=\"nova-service\">");
    try self.result.appendSlice("<strong>service</strong> ");
    try self.result.appendSlice(try self.escape(service.name));
    try self.emitLine(" {");
    for (service.methods.items) |method| {
        try self.result.appendSlice("  <span class=\"nova-method\">");
        try self.result.appendSlice(try self.escape(method.name));
        try self.result.appendByte('(');
        for (method.params.items, 0..) |p, i| {
            if (i > 0) try self.result.appendSlice(", ");
            try self.result.appendSlice(try self.escape(p.name));
            try self.result.appendSlice(": ");
            try self.result.appendSlice(try self.escape(p.type_name));
        }
        try self.result.appendByte(')');
        if (method.returns) |r| {
            try self.result.appendSlice(" → ");
            try self.result.appendSlice(try self.escape(r));
        }
        try self.emitLine("</span>");
    }
    try self.emitLine("}");
    try self.emitLine("</div>");
}

fn renderBiblioEntry(self: *Renderer, entry: *types.BiblioEntry) !void {
    const author = entry.attrs.get("author") orelse "";
    const title = entry.attrs.get("title") orelse "";
    const year = entry.attrs.get("year") orelse "";
    try self.result.appendSlice("<p id=\"bib-");
    try self.result.appendSlice(try self.escape(entry.key));
    try self.result.appendSlice("\">[");
    try self.result.appendSlice(try self.escape(entry.key));
    try self.result.appendSlice("] ");
    try self.result.appendSlice(try self.escape(author));
    try self.result.appendSlice(", <em>");
    try self.result.appendSlice(try self.escape(title));
    try self.result.appendSlice("</em>, ");
    try self.result.appendSlice(try self.escape(year));
    try self.emitLine(".</p>");
}

fn emitRaw(self: *Renderer, s: []const u8) !void {
    try self.result.appendSlice(s);
    try self.result.appendByte('\n');
}

fn emitLine(self: *Renderer, s: []const u8) !void {
    try self.result.appendSlice(s);
    try self.result.appendByte('\n');
}

fn emitIndent(self: *Renderer, level: u32) !void {
    var i: u32 = 0;
    while (i < level) : (i += 1) {
        try self.result.appendSlice("  ");
    }
}

fn escape(self: *Renderer, s: []const u8) ![]const u8 {
    var buf = std.ArrayList(u8).init(self.allocator);
    for (s) |c| {
        switch (c) {
            '&' => try buf.appendSlice("&amp;"),
            '<' => try buf.appendSlice("&lt;"),
            '>' => try buf.appendSlice("&gt;"),
            '"' => try buf.appendSlice("&quot;"),
            '\'' => try buf.appendSlice("&#39;"),
            else => try buf.append(c),
        }
    }
    return try self.allocator.dupe(u8, buf.items);
}

const DEFAULT_STYLES =
    \\body { font-family: 'Georgia', 'Noto Serif CJK', serif; line-height: 1.7; color: #333; max-width: 900px; margin: 0 auto; padding: 2rem; background: #fafafa; }
    \\.nova-document { background: #fff; padding: 2.5rem; border-radius: 4px; box-shadow: 0 1px 4px rgba(0,0,0,0.1); }
    \\h1, h2, h3, h4 { color: #1a1a1a; margin-top: 1.5em; margin-bottom: 0.5em; font-weight: 600; }
    \\h1 { font-size: 2em; border-bottom: 2px solid #eee; padding-bottom: 0.3em; }
    \\h2 { font-size: 1.5em; border-bottom: 1px solid #eee; padding-bottom: 0.2em; }
    \\p { margin: 0.8em 0; text-align: justify; }
    \\em { font-style: italic; }
    \\strong { font-weight: bold; }
    \\code { font-family: 'Fira Code', 'Consolas', monospace; background: #f0f0f0; padding: 0.15em 0.3em; border-radius: 3px; font-size: 0.9em; }
    \\pre { background: #f5f5f5; padding: 1em; border-radius: 4px; overflow-x: auto; }
    \\a { color: #0366d6; text-decoration: none; }
    \\a:hover { text-decoration: underline; }
    \\table { border-collapse: collapse; width: 100%; margin: 1em 0; }
    \\th, td { border: 1px solid #ddd; padding: 8px 12px; text-align: left; }
    \\th { background: #f5f5f5; font-weight: 600; }
    \\tr:nth-child(even) { background: #fafafa; }
    \\ul, ol { padding-left: 2em; margin: 0.5em 0; }
    \\li { margin: 0.3em 0; }
    \\blockquote { border-left: 4px solid #ddd; margin: 1em 0; padding: 0.5em 1em; color: #666; }
    \\.math { font-family: 'STIX', 'Latin Modern Math', serif; }
    \\.math-display { display: block; text-align: center; margin: 1em 0; overflow-x: auto; }
    \\.nova-meta { font-size: 0.9em; color: #888; margin: 1em 0; padding: 0.5em; background: #f9f9f9; border-radius: 4px; }
    \\.nova-schema, .nova-service { background: #f8f8ff; border: 1px solid #dde; padding: 1em; margin: 1em 0; border-radius: 4px; font-family: 'Fira Code', monospace; font-size: 0.9em; }
    \\.nova-field { margin: 0.3em 0; }
    \\.nova-tag { color: #888; }
    \\.nova-def { color: #444; }
    \\.nova-type { color: #b44; }
    \\.nova-ref { color: #0366d6; cursor: pointer; border-bottom: 1px dotted #0366d6; }
    \\.footnotes { margin-top: 2em; padding-top: 1em; border-top: 1px solid #ddd; font-size: 0.9em; color: #666; }
;
};
