import { Fragment, type ReactNode } from "react";

const inlineToken =
  /(`[^`\n]+`)|(\[([^\]\n]+)\]\(([^\s()]+(?:\([^\s()]*\)[^\s()]*)*)\))|(\*\*([^*]+)\*\*|__([^_]+)__)|(\*([^*\n]+)\*|_([^_\n]+)_)|(<https?:\/\/[^\s<>]+>)/gi;

function safeLink(url: string) {
  return /^(https?:\/\/|mailto:|tel:)/i.test(url) ||
    /^\/(?![/\\])/.test(url) ||
    url.startsWith("#")
    ? url
    : undefined;
}

function inline(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  let cursor = 0;
  for (const match of text.matchAll(inlineToken)) {
    const [
      token,
      code,
      link,
      label,
      url,
      strong,
      bold,
      boldUnderscore,
      emphasis,
      italic,
      italicUnderscore,
      autolink,
    ] = match;
    const index = match.index;
    parts.push(text.slice(cursor, index));
    const href = safeLink(url ?? autolink?.slice(1, -1) ?? "");
    let node: ReactNode = token;
    if (code) node = <code>{code.slice(1, -1)}</code>;
    else if (href) {
      const webLink = /^https?:\/\//i.test(href);
      node = (
        <a
          href={href}
          target={webLink ? "_blank" : undefined}
          rel={webLink ? "noopener noreferrer" : undefined}
        >
          {link ? label : href}
        </a>
      );
    } else if (strong) node = <strong>{inline(bold ?? boldUnderscore)}</strong>;
    else if (emphasis) node = <em>{italic ?? italicUnderscore}</em>;
    parts.push(<Fragment key={index}>{node}</Fragment>);
    cursor = index + token.length;
  }
  parts.push(text.slice(cursor));
  return parts;
}

const listItem = /^( {0,3})([-+*]|\d{1,9}[.)]) +(.*)$/;
const heading = /^(#{1,6}) +(.+)$/;
const fence = /^ {0,3}(`{3,}|~{3,})/;
const quote = /^ {0,3}> ?/;
const isBlock = (line: string) =>
  listItem.test(line) ||
  heading.test(line) ||
  fence.test(line) ||
  quote.test(line);

function blocks(lines: string[], depth = 0): ReactNode[] {
  const result: ReactNode[] = [];
  for (let i = 0; i < lines.length; ) {
    const key = i;
    const line = lines[i++];
    if (!line.trim()) continue;
    if (depth >= 8) {
      result.push(<p key={key}>{inline(line)}</p>);
      continue;
    }
    const opening = line.match(fence);
    const title = line.match(heading);
    let item = line.match(listItem);
    if (opening) {
      const code = [];
      while (i < lines.length && !lines[i].trim().startsWith(opening[1]))
        code.push(lines[i++]);
      if (i < lines.length) i++;
      result.push(
        <pre key={key}>
          <code>{code.join("\n")}</code>
        </pre>,
      );
    } else if (title) {
      const Heading =
        title[1].length === 1 ? "h3" : title[1].length === 2 ? "h4" : "h5";
      result.push(<Heading key={key}>{inline(title[2])}</Heading>);
    } else if (item) {
      const ordered = /^\d/.test(item[2]);
      const start = ordered ? Number.parseInt(item[2], 10) : undefined;
      const List = ordered ? "ol" : "ul";
      const items = [];
      while (item && /^\d/.test(item[2]) === ordered) {
        const indent = item[0].length - item[3].length;
        const content = [item[3]];
        while (i < lines.length && lines[i].startsWith(" ".repeat(indent)))
          content.push(lines[i++].slice(indent));
        items.push(<li key={items.length}>{blocks(content, depth + 1)}</li>);
        item = lines[i]?.match(listItem) ?? null;
        if (item && /^\d/.test(item[2]) === ordered) i++;
      }
      result.push(
        <List key={key} start={start}>
          {items}
        </List>,
      );
    } else if (quote.test(line)) {
      const content = [line.replace(quote, "")];
      while (i < lines.length && quote.test(lines[i]))
        content.push(lines[i++].replace(quote, ""));
      result.push(
        <blockquote key={key}>{blocks(content, depth + 1)}</blockquote>,
      );
    } else {
      const paragraph = [line];
      while (i < lines.length && lines[i].trim() && !isBlock(lines[i]))
        paragraph.push(lines[i++]);
      result.push(<p key={key}>{inline(paragraph.join("\n"))}</p>);
    }
  }
  return result;
}

export default function MessageMarkdown({ content }: { content: string }) {
  return (
    <div className="message-markdown">{blocks(content.split(/\r?\n/))}</div>
  );
}
