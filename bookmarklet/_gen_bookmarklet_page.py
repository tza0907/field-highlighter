# 由 bookmarklet-src.js 生成 书签版标红.html（自动处理 & 转义）
# 脚本基于自身所在目录读取/写出，从任意目录运行均可。
import io, os

HERE = os.path.dirname(os.path.abspath(__file__))
src_path = os.path.join(HERE, 'bookmarklet-src.js')
out_path = os.path.join(HERE, u'书签版标红.html')

src = io.open(src_path, 'r', encoding='utf-8').read().strip()
href = src.replace('&', '&amp;')

html = u'''<!DOCTYPE html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>字段标红 - 书签版（免安装 · 队列 + 导入）</title>
    <style>
      body { font-family: -apple-system, "Segoe UI", "Microsoft YaHei", sans-serif; background: #fafafa; color: #222; margin: 0; padding: 24px; }
      .card { max-width: 680px; margin: 0 auto; background: #fff; border: 1px solid #eee; border-radius: 12px; padding: 24px; }
      h1 { font-size: 18px; margin: 0 0 4px; }
      .sub { color: #888; font-size: 12px; margin-bottom: 18px; }
      .bm { display: inline-block; background: #e53935; color: #fff; padding: 12px 24px; border-radius: 8px; font-weight: 700; text-decoration: none; font-size: 15px; cursor: move; }
      ol { line-height: 2; font-size: 14px; }
      .note { font-size: 12px; color: #999; line-height: 1.8; margin-top: 14px; }
      textarea { width: 100%; height: 90px; font-size: 11px; color: #666; border: 1px solid #eee; border-radius: 8px; padding: 8px; margin-top: 10px; }
      b.red { color: #e53935; }
      table { border-collapse: collapse; font-size: 13px; margin-top: 6px; }
      td, th { border: 1px solid #eee; padding: 5px 12px; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>字段标红 · 书签版（队列 + 导入）</h1>
      <div class="sub">公司电脑装不了扩展时的免安装方案：不装任何东西，只加一个书签；带队列管理和 CSV 导入导出</div>

      <ol>
        <li>先显示书签栏：按 <b>Ctrl+Shift+B</b>。</li>
        <li>把下面这个红色按钮<b class="red">拖到书签栏</b>上：</li>
      </ol>
      <p style="text-align: center;">
        <a class="bm" href="HREF_PLACEHOLDER">字段标红</a>
      </p>
      <ol start="3">
        <li>打开审核页面，点一下书签栏上的「字段标红」，页面右上角会弹出<b>悬浮面板</b>。</li>
        <li>在面板里逐条添加「类型 + 关键词」，或点「导入CSV」批量导入（格式：关键词,类型）。</li>
        <li>匹配内容立即变红；点“同意”换下一条会<b>自动重新标红</b>；面板底部显示命中数。</li>
        <li>「导出CSV」可把队列存成表格备份；「清空」清空队列；点面板 × 或再点一次书签 = 关闭。</li>
      </ol>

      <table>
        <tr><th>CSV 列</th><th>说明</th></tr>
        <tr><td>关键词</td><td>要标红的词（第一列，必填）</td></tr>
        <tr><td>类型</td><td>分类备注（第二列，可选）</td></tr>
      </table>

      <div class="note">
        说明：队列按网站分别记住（localStorage），下次打开同站点自动恢复；数据不出本机。
        书签版是精简版；统计、按站点多队列、备份加密等完整功能请使用扩展版。<br />
        不能拖拽时，可手动新建书签，把下面这段完整粘贴到“网址”一栏：
      </div>
      <textarea readonly onclick="this.select()">RAW_PLACEHOLDER</textarea>
    </div>
  </body>
</html>
'''

html = html.replace('HREF_PLACEHOLDER', href).replace('RAW_PLACEHOLDER', src)
io.open(out_path, 'w', encoding='utf-8').write(html)
print(u'书签版标红.html 已生成，书签代码 %d 字符' % len(src))
