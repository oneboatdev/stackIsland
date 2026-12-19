import assert from 'node:assert/strict'
import test from 'node:test'
import { createMarkdownRenderer } from 'vitepress'
import config from '../.vitepress/config.js'

const md = await createMarkdownRenderer(process.cwd(), config.markdown)

test('表格保留原生列布局并渲染单、双、四美元符号公式', () => {
  const html = md.render('| A | B | C |\n|---|---|---|\n| $x$ | $$ y $$ | $$$$z$$$$ |')
  assert.match(html, /<div class="table-wrapper" tabindex="0"><table>/)
  assert.equal(html.match(/<td><mjx-container/g)?.length, 3)
  assert.doesNotMatch(html, /\$|merror|display="true"/)
})

for (const marker of ['$$', '$$$$']) {
  test(marker + ' 独占一行或多行时渲染为块级公式', () => {
    for (const body of ['x^2', '\n\\frac{a}{b}\n']) {
      const html = md.render(marker + body + marker)
      assert.match(html, /^<mjx-container [^>]*display="true"/)
      assert.doesNotMatch(html, /\$|merror/)
    }
  })

  test(marker + ' 位于行首时保留后续正文和行内代码', () => {
    const formula = marker + 'x' + marker
    const html = md.render(formula + ' 示例 `' + formula + '`')
    assert.match(html, /^<p><mjx-container /)
    assert.ok(html.includes(' 示例 <code>' + formula + '</code>'))
    assert.ok(md.render(marker + '未闭合\n\n正文').includes('<p>正文</p>'))
  })
}
