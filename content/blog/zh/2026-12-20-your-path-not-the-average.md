---
title: "你的速度是一条路径，不是一个平均值"
desc: "CDN 调度器为百万用户的平均值优化，而你的机器只走一条路径。从自己的椅子上看到域名的完整候选池，量一遍，钉住赢家。"
date: 2026-12-20
group: guides
order: 1
sub: "多 CDN 调度，从本机看"
---

CDN 调度器有一份大工作：同时让几百万用户拿到快内容，横跨成千上万张网络，并在大部分用户察觉之前把流量挪开。这份工作它做得很好——用架设在互联主干节点的健康探针、把决策汇总到整个区域、加上 DNS TTL 的耐心。对"所有用户这个总体"而言，这套机制就是对的。

你的机器不在那个总体里。它只走一条路径：一家 ISP、一段最后一公里、一张 BGP 表。当这条路径恰好是最有意思的那个，关心你的那个数字并没有被发布在任何地方——但它可以测，在你自己的椅子上，一分钟左右就能测出来。这篇指南讲怎么测。

## 两个答案，都对

以 `cdn.jsdelivr.net` 为例，它确实是多 CDN 域名。问本地默认解析器，你拿到一族地址——比如 Fastly 那一族。再用带 EDNS-client-subnet 提示的 DoH、从不同地域问一次，两族都出现：Cloudflare 和 Fastly，各自在某些地方占优。

两个答案都没错。本地解析器回答的是"这批订阅者由调度树的哪一支服务"；完整的 DoH 视图回答的是"到底哪些厂商在服务这个域名"。实际差别在别处：普通客户端只看得到第一个视图。如果你分到的那一族今天正好是慢的那条路，重试同一个地址只会再次确认它——而备选边缘一直只隔一个 DoH 查询，早就部署好、早就在服务了。

调度还会权衡速度以外的东西。赞助配额、合同分层、容量定价——流量会朝商业条款指向的地方去。这是正当运维在回答"容量在哪里更划算"。那和"你哪里最快"是两个问题——而后者，你自己就能回答。

## 怎么测

SpinIP 用域名自己的客户端会用的方式问域名的问题：走带 ECS 提示的 DoH 解析，多轮取并集，然后用三层漏斗测每个候选——TCP 连接（免费）、带域名自己 SNI 的 TLS 握手（几 KB）、一次 HTTP 下载排吞吐。你的 DNS 默认答案以同样的模式一起测，作为要超越的基线。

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
baseline: { ip: "151.101.1.69", tls_ms: 43.11, ttfb_ms: 47.02, mbps: 0.61, colo: "SIN", http: 301 }
cdn: [{ name: "cloudflare", count: 2 }, { name: "fastly", count: 4 }]
rows:
  - { rank: 1, ip: "104.16.86.19", tls_ms: 38.20, ttfb_ms: 41.35, mbps: 0.94, colo: "SIN", http: 301, cdn: "cloudflare" }
  - { rank: 2, ip: "151.101.1.69", tls_ms: 43.11, ttfb_ms: 47.02, mbps: 0.61, colo: "SIN", http: 301, cdn: "fastly" }
  # ... 另外四行，域名实际拥有的每个候选都在里面
```

怎么看它：

- `on` 是成员关系答案，在完整候选池上算出来：哪些 CDN 服务这个域名。它永远不受你设的偏好影响——关于域名的事实保持完整。
- `baseline` 是你的 DNS 默认答案，用和其他一切相同的方式测。比较是同口径的。
- 每行都带自己的 `http` 状态码。这里每行都是 `301`，是域名在说"根路径会重定向"——看得见，不用猜，而且排名退回握手延迟，这正是重定向下应有的行为。
- 没有应答的候选会列出它停在哪一层——见[场景指南 4](/zh/blog/2026-12-20-attribute-by-layer/)。

## 选一家：`--prefer`

当你只想要其中一族——比如你的流量在 Cloudflare 上不计费——`--prefer` 在开赛前过滤参赛者：

```bash
spinip test cdn.jsdelivr.net --prefer cloudflare
# note: prefer cloudflare: kept 2/6 candidates
# on: ["cloudflare", "fastly"]   <- 仍然是完整候选池
```

偏好决定谁进比赛，测量仍然决定谁赢。如果偏好那一族在今天的应答里没有候选，这次运行会把所有人都排一遍，并在 note 里说明——解析器只给了它有的。如果你偏好的那家输给了你的基线，结论行也会照实说：你拿到的是测量结果，不是愿望。

## 你拿到什么

- 这个域名的完整候选池，从你的机器上测出来，大约一分钟。
- 一个与 DNS 默认答案同口径的结论。
- 一个动作：`sudo spinip apply` 把赢家写进 `/etc/hosts`，写在 SpinIP 自己的标记块之间；`spinip clean` 随时把你带回 DNS。[钉住会改变什么、不会改变什么](/zh/blog/2026-12-20-pin-what-you-measured/)有细节。

## 接着读

- [流量跟着账单走，不跟着地图走](/zh/blog/2026-12-20-traffic-follows-billing/)——当有意思的部分是路由而不是边缘时。
- [计量网络](/zh/blog/2026-12-20-metered-links-few-mb/)——同样的排名，只花常量级几 MB。
- [为单机设计](/zh/blog/2026-12-20-designing-for-one-machine/)——这套流程背后的设计笔记。

<div class="more">
  <a href="https://spinip.github.io/zh/">试试 SpinIP —— 把最快的边缘 IP 钉进 /etc/hosts</a>
</div>
