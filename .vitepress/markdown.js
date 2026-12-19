// 在段落和表格中复用 MathJax 的行内渲染，保留原有的 $…$ 规则。
const inlineMath = /([$]{4}|[$]{2})((?:\\[^\n]|[^\\$\n])+)\1(?!\$)/y

function parseInlineMath(state, silent) {
  if (!state.src.startsWith('$$', state.pos)) return false

  inlineMath.lastIndex = state.pos
  const match = inlineMath.exec(state.src)
  if (!match || inlineMath.lastIndex > state.posMax || !match[2].trim()) return false

  if (!silent) {
    const token = state.push('math_inline', 'math', 0)
    token.markup = match[1]
    token.content = match[2].trim()
  }
  state.pos = inlineMath.lastIndex
  return true
}

// 只有公式独占一行或多行时才生成块，避免吞掉同一行的后续正文。
function parseBlockMath(state, start, end, silent) {
  const pos = state.bMarks[start] + state.tShift[start]
  if (!state.src.startsWith('$$', pos)) return false
  const markup = state.src.startsWith('$$$$', pos) ? '$$$$' : '$$'

  for (let line = start; line < end; line++) {
    if (!state.isEmpty(line) && state.sCount[line] < state.blkIndent) return false
    const from = line === start ? pos + markup.length : state.bMarks[line] + state.tShift[line]
    const text = state.src.slice(from, state.eMarks[line]).trimEnd()
    // 跳过转义的美元符号，结束标记必须与开头等长并位于行尾。
    const close = /(?<!\\)(?:\\\\)*([$]{2,})/.exec(text)
    if (!close) continue
    if (close[1] !== markup || close.index + close[0].length !== text.length) return false

    const source = state.getLines(start, line + 1, state.sCount[start], false)
    const content = source.trim().slice(markup.length, -markup.length).trim()
    if (!content) return false
    if (silent) return true

    const token = state.push('math_block', 'math', 0)
    token.block = true
    token.markup = markup
    token.content = content
    token.map = [start, line + 1]
    state.line = line + 1
    return true
  }
  return false
}

export default function configureMarkdown(md) {
  md.inline.ruler.before('math_inline', 'multi_dollar_math', parseInlineMath)
  md.block.ruler.at('math_block', parseBlockMath, {
    alt: ['paragraph', 'reference', 'blockquote', 'list']
  })

  // 将横向滚动和键盘焦点移到外层，表格本身使用原生列宽布局。
  md.renderer.rules.table_open = (tokens, idx, options, env, self) =>
    '<div class="table-wrapper" tabindex="0">' + self.renderToken(tokens, idx, options)
  md.renderer.rules.table_close = () => '</table></div>\n'
}
