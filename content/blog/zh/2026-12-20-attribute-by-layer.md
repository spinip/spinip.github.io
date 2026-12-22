---
title: "慢的是你，还是他们？一条命令，十秒见分晓 —— 默认答案 1800ms，兄弟候选 15ms"
desc: "一个机架、一个依赖、状态页全绿。SpinIP 给每个停住的候选标上 tcp / tls / http，每一层指向不同的下一步。"
date: 2026-12-20
group: guides
order: 4
persona: |
  初级：值班的人，只想快点知道该找谁
  高级：SRE，想看归因口径与失败分层
goal: "让读者在下次排障时先跑 spinip test，看 failures 块"
audience_now: "值班 / SRE"
value: "十秒知道慢的是你这边还是他们那边"
---

全绿，只有一台机器还在等。一条命令，几秒钟告诉你慢的是你这边还是他们那边。

## 一张表：谁活着、谁停了、停在哪一层

```bash
spinip test cdn.jsdelivr.net --yml
```

> 下面是节选：完整的一节还带 `path`、`scanned_at`、`aliases` 等字段，`spinip --yml` 自己会给。

```yaml
---
preset: "cdn.jsdelivr.net"
source: "doh"
probed: 6
resolved: 6
on: ["cloudflare", "fastly"]
baseline: { ip: "151.101.65.91", tls_ms: 1793.44, ttfb_ms: 0.00, mbps: 0.00, colo: "", http: 0 }
failures:
  - { ip: "151.101.1.229", stage: "tcp", reason: "no answer within the L1 window" }
rows:
  - { rank: 1, ip: "104.16.86.19", tls_ms: 15.20, ttfb_ms: 18.35, mbps: 6.94, colo: "SIN", http: 301, cdn: "cloudflare" }
  - { rank: 2, ip: "151.101.1.69", tls_ms: 16.01, ttfb_ms: 19.02, mbps: 6.40, colo: "SIN", http: 301, cdn: "fastly" }
```

你的默认答案躺在 failures 里，1800 毫秒；同一家厂商的兄弟候选 15 毫秒就应答。这一张表就把"是我们还是他们"结了，不用开工单。

## 每个失败都告诉你下一步做什么

| 层 | 含义 | 你该做什么 |
|---|---|---|
| `tcp` | 连接窗口内没有应答 | 路径或节点问题——换一个候选 |
| `tls` · 证书不覆盖这个 SNI | 这个边缘服务别的域名，不服务你的 | 边界在配置——由这个域名自己的候选池决定还有没有别的能用 |
| `tls` · 握手被拒或超时 | 边缘或中间的路径不接受 | 看是哪一侧：兄弟候选都正常，问题就指向边缘 |
| `http` | 握手正常，答案始终没有首字节 | 边缘应答很慢——换一个候选 |

这些层指向的下一步各不相同，有时甚至相反。有的说*马上换路*，有的说*停下来读，这是边界*，有的说*看中间的网*。一句"它超时了"恰好抹掉了你最需要的那个区别。

状态码也跟着健康行走：`301`、`403`、`530` 各自解释了某个读数偏低的吞吐列，数字和它的解释一起出现。

## 现在就把流量挪走 —— 想回随时回

```bash
sudo spinip apply    # 把测出来的赢家钉进 SpinIP 的标记块
spinip check         # 验证：钉住期间每个 host 一次握手
spinip clean         # 厂商的 DNS 追上来之后，一条命令交还
```

`test` 和 `check` 只读，从不提权；`apply` 是唯一的写动作，只动自己的标记块。你在被钉住的赢家上待多久完全由你决定——这次热切换是绕开 TTL 那个钟，不是改写它。

## CI 里也能用：重度下载之前加两行

```yaml
# 放在 workflow 的重度下载之前
- run: curl -fsSL https://spinip.github.io/install.sh | sh
# docker pull 走 daemon，吃得到这份 /etc/hosts；
# 容器里的 npm install 吃不到（Docker 另行生成并挂载 hosts）
- run: sudo spinip apply || true
```

`apply` 幂等：钉住仍然健康的 runner，每个厂商只花一次握手，不写 hosts，所以提权那一步在真有变化之前都是空转。

## 这张表给你什么

- 一条命令，输出是一张带归因的表：基线、活下来的候选、每个停住的候选和它停在哪一层。
- "是我们还是他们"有证据地回答，而状态页还在慢慢追。
- 一次可回退的热切换，和一条命令的归途。

下一篇：[游戏更新，跑出你带宽该有的速度](/zh/blog/2026-12-20-faster-game-downloads/)。

<div class="more">
  <a href="https://spinip.github.io/zh/">试试 SpinIP —— 把最快的边缘 IP 钉进 /etc/hosts</a>
</div>
