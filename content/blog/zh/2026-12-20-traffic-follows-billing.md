---
title: "同城有机房，流量却跨洋 —— 换一段地址，延迟 244ms → 12ms"
desc: "CDN 在你的城市有机房，你的包却从另一个大洲过来。把厂商宣告的地址全问一遍，把留在本地的那段钉住。"
date: 2026-12-20
group: guides
order: 2
persona: |
  初级：知道慢、但不知道为什么的人
  高级：懂 BGP 与互联，想知道哪段地址在本地互联
goal: "让读者跑一次 spinip check cloudflare，把本地互联的那段钉住"
audience_now: "跨洋绕路的用户"
value: "延迟从 244ms 降到 12ms"
---

CDN 在你的城市有机房，你的流量却从另一个大洲绕过来。SpinIP 按厂商宣告的网段逐段采样（每个 /24 取一个地址，每个厂商最多 2000 个），找出留在本地的那一段。

## 把厂商宣告的网段逐段采样，留在本地的那段自己浮出来

Anycast 的意思是厂商从很多机房宣告同一段地址，而宣告是可以按网段拧的旋钮。所以同一家厂商的两段地址可能落在不同地方：解析器给你的那段正被长距离拖着走，它的兄弟网段却跟你的本地交换中心直连。

```bash
spinip check cloudflare --yml
```

> 下面是节选：完整的一节还带 `path`、`scanned_at`、`aliases` 等字段，`spinip --yml` 自己会给。

```yaml
---
preset: "cloudflare"
source: "scan"
probed: 1986
baseline: { ip: "104.17.9.19", tls_ms: 244.10, ttfb_ms: 249.87, mbps: 1.02, colo: "MIA", http: 200 }
rows:
  - { rank: 1, ip: "104.16.86.19", tls_ms: 12.55, ttfb_ms: 15.30, mbps: 6.11, colo: "SIN", http: 200 }
  - { rank: 2, ip: "104.16.85.19", tls_ms: 13.10, ttfb_ms: 16.02, mbps: 5.87, colo: "SIN", http: 200 }
```

横着看 `colo` 这一列：同一家厂商、同一个城市，两个大洲。差别是一次发生在离你很远的地方的路由决策，而它值几十 MB 每秒。

## 把大洋这一侧有应答的钉住

```bash
sudo spinip apply    # 钉住赢家
spinip check         # 每个 host 一次握手做验证
spinip clean         # 随时交还给 DNS
```

## 这给你换来什么

- 默认答案一直没给你的那段本地互联地址。
- 凡走这一段的域名，一起受益。
- 一个便宜到路由一变就能重跑的检查——路由确实会变。

**说清边界。** 这套办法在厂商把服务铺到很多网段时有效，Cloudflare 就是典型。只集中在少数网段的厂商能选的备选就少；如果它们全都压在同一条物理线路上，换个地址帮助不大。扫描会如实报告它找到了什么——而当答案是"换一家厂商"时，那依然是你需要的事实。

下一篇：[在计量网络上做同样的扫描，只花几张照片的流量](/zh/blog/2026-12-20-metered-links-few-mb/)。

<div class="more">
  <a href="https://spinip.github.io/zh/">试试 SpinIP —— 把最快的边缘 IP 钉进 /etc/hosts</a>
</div>
