import katex from "katex";
import MarkdownIt from "markdown-it";

const markdown = new MarkdownIt({
  breaks: false,
  html: false,
  linkify: true,
  typographer: false,
});

const defaultLinkOpen =
  markdown.renderer.rules.link_open ??
  ((tokens, index, options, _environment, renderer) =>
    renderer.renderToken(tokens, index, options));

markdown.renderer.rules.link_open = (
  tokens,
  index,
  options,
  environment,
  renderer,
) => {
  const token = tokens[index];
  const href = token.attrGet("href") ?? "";
  if (/^https?:\/\//i.test(href)) {
    token.attrSet("target", "_blank");
    token.attrSet("rel", "nofollow noopener noreferrer");
  }
  return defaultLinkOpen(tokens, index, options, environment, renderer);
};

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderMath(source, displayMode) {
  try {
    return katex.renderToString(source, {
      displayMode,
      output: "html",
      strict: false,
      throwOnError: false,
      trust: false,
    });
  } catch {
    return escapeHtml(displayMode ? `$$${source}$$` : `$${source}$`);
  }
}

function protectFencedCode(source) {
  const blocks = [];
  const replaced = source.replace(
    /```[^\n]*\n[\s\S]*?```/g,
    (block) => {
      const index = blocks.push(block) - 1;
      return `\nOL_CODE_BLOCK_${index}_END\n`;
    },
  );
  return { source: replaced, blocks };
}

function restoreFencedCode(rendered, blocks) {
  return rendered.replace(/OL_CODE_BLOCK_(\d+)_END/g, (_match, index) =>
    markdown.renderer.render(
      markdown.parse(blocks[Number(index)] ?? "", {}),
      markdown.options,
      {},
    ),
  );
}

export function renderMarkdown(source = "") {
  const protectedSource = protectFencedCode(String(source));
  const mathTokens = [];
  const withMath = protectedSource.source
    .replace(/\$\$([\s\S]+?)\$\$/g, (_match, formula) => {
      const token = `OL_MATH_BLOCK_${mathTokens.length}_END`;
      mathTokens.push(renderMath(formula.trim(), true));
      return `\n${token}\n`;
    })
    .replace(/\$([^$\n]+?)\$/g, (_match, formula) => {
      const token = `OL_MATH_INLINE_${mathTokens.length}_END`;
      mathTokens.push(renderMath(formula.trim(), false));
      return token;
    });

  let rendered = markdown.render(withMath);
  rendered = rendered.replace(/OL_MATH_(BLOCK|INLINE)_(\d+)_END/g, (_match, _kind, index) =>
    mathTokens[Number(index)] ?? "",
  );
  return restoreFencedCode(rendered, protectedSource.blocks);
}

export function plainText(source = "", limit = 220) {
  const text = String(source)
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)]\([^)]*\)/g, "$1")
    .replace(/[#>*_`~$|-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > limit ? `${text.slice(0, limit)}…` : text;
}
