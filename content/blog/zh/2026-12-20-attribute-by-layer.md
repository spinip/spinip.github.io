---
title: "先按层归因，再挪流量"
desc: "一个机架、一个依赖、状态页全绿：给每个停住的候选标上 tcp / tls / http，每一层都指向不同的下一步——是马上换路，还是停下来读答案。"
date: 2026-12-20
group: guides
order: 4
sub: "一个依赖，一个机架，一个答案"
---

每个值班的人都认识这种局面：第三方状态页是绿的，全球监控是绿的，而恰恰有一个机架——或一个办公室，或一个 CI 池——在等恰恰那一个依赖。某一个边缘节点这一小时状态不佳。CDN 自己的 DNS 要等它的检测累积、TTL 过期，才会把那个 PoP 摘出去：最好也要几分钟。那套流程对全球平均值是对的，但它跟你不是一个时钟。

那一刻你要的不是更多速度，而是一个带归因的答案，几秒钟内给出：*哪一层停的，责任在哪一侧，流量现在能不能挪？*

## 怎么测

```bash
spinip test cdn.jsdelivr.net --yml
```

```yaml
---
preset: "cdn.jsdelivr.net"
source: "doh"
probed: 6
resolved: 6
on: ["cloudflare", "fastly"]
baseline: { ip: "151.101.65.91", tls_ms: 1793.44, ttfb_ms: 0.00, mbps: 0.00, colo: "", http: 0 }
cdn: [{ name: "cloudflare", count: 2 }, { name: "fastly", count: 4 }]
failures:
  - { ip: "151.101.65.91", stage: "tls", reason: "handshake refused or timed out" }
rows:
  - { rank: 1, ip: "104.16.86.19", tls_ms: 15.20, ttfb_ms: 18.35, mbps: 6.94, colo: "SIN", http: 301, cdn: "cloudflare" }
  - { rank: 2, ip: "151.101.1.69", tls_ms: 16.01, ttfb_ms: 19.02, mbps: 6.40, colo: "SIN", http: 301, cdn: "fastly" }
  # 你的 DNS 默认答案在 failures 里；同厂商的兄弟候选 15 毫秒就有应答
```

## 读 failures 块

每个停住的候选都带着"看见它停下的那一层"，以及那一层能站得住的理由：

| 层 | 含义 | 下一步 |
|---|---|---|
| `tcp` | 连接窗口内没有应答 | 路径或节点问题——换一个候选 |
| `tls` · 证书不覆盖这个 SNI | 这个边缘服务别的域名，不服务你的 | 边界在配置——由这个域名自己的候选池决定还有没有别的候选能用 |
| `tls` · 握手被拒或超时 | 边缘或中间的路径不接受 | 看是哪一侧：兄弟候选都正常，问题就指向边缘 |
| `http` | 握手正常，答案始终没有首字节 | 边缘应答很慢——换一个候选 |

这些层指向的下一步各不相同，甚至相反。有的说*马上换路*，有的说*停下来读，这是边界*，有的说*看中间的网*。一句"它超时了"恰好抹掉你需要的那点区别；归因把它留住。而当所有候选都有应答时，failures 块直接不存在——这个"没有"本身就是答案。

状态码也跟着健康行走：`301`、`403`、`530` 各自解释了某个读数偏低的吞吐列。状态行本来就在响应里；现在它被打印出来，于是数字和它的解释一起出现。

## 然后挪流量

```bash
sudo spinip apply    # 钉住测出来的赢家，写在 SpinIP 的标记块之间
spinip check         # 验证：每个 host 一次握手，钉住期间一直有效
spinip clean         # 等厂商的 DNS 追上来，一条命令交还回去
```

这些动词的权限边界是诚实的：`test` 和 `check` 只读，从不提权；`apply` 是唯一的写动作，只动自己的标记块；`clean` 也只删自己的标记。你留在被钉住的赢家上多久，完全由你决定——这次热切换是绕开 TTL 那个钟，不是改写它。

## CI 版本

每次提交都要拉镜像的 CI runner，和值班的人看着同一个钟：它有的是超时，不是几分钟。重度下载之前加两行：

```yaml
# .github/workflows/ci.yml — 在大下载之前先钉边缘
- run: curl -fsSL https://spinip.github.io/install.sh | sh
- run: sudo spinip apply || true   # 在 npm install / docker pull 之前
```

`apply` 是幂等且增量的：钉住仍然健康的 runner，每个厂商只花一次握手，不写 hosts。调度变化时，下一次运行会自己重新测量并重新钉。

## 你拿到什么

- 一条命令，输出是一张带归因的表：基线、活下来的候选，以及每个停住的候选和它停在哪一层。
- "是我们还是他们"这个问题有证据地回答，几秒钟内完成——而状态页还在慢慢追。
- 一次可回退的热切换，以及世界重新收敛后一条命令交还给 DNS。

## 接着读

- [你的速度是一条路径，不是一个平均值](/zh/blog/2026-12-20-your-path-not-the-average/)——候选池是怎么凑齐的。
- [钉住你测过的东西](/zh/blog/2026-12-20-pin-what-you-measured/)——让钉住安全的构造规则。

<div class="more">
  <a href="https://spinip.github.io/zh/">试试 SpinIP —— 把最快的边缘 IP 钉进 /etc/hosts</a>
</div>
