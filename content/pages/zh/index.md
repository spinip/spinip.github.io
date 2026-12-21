---
title: "把最快的边缘 IP 钉进你的 /etc/hosts"
desc: "SpinIP 从你自己的机器上测出哪个 CDN 边缘最快 —— TCP 连接、带域名自己 SNI 的 TLS 握手、一次 HTTP 下载 —— 再把赢家钉进 /etc/hosts。零驻留，单个静态二进制。"
---

<div class="hero">
  <h1>同一个文件，下载快 6.8 倍 —— 一条命令，不用改路由器<br /><span class="accent">带宽 0.7 → 5.0 Mb/s，响应 339ms → 197ms（实测）</span></h1>
  <div class="installbox">
    <code>curl -fsSL https://spinip.github.io/install.sh | sh</code>
    <button class="copy" data-copy="curl -fsSL https://spinip.github.io/install.sh | sh" data-copied="已复制">复制</button>
  </div>
  <p class="alt-install">也可以从你语言的仓库装：<code>cargo install spinip</code> —— Rust，<a href="https://crates.io/crates/spinip">crates.io</a> · <code>go install github.com/spinip/spinip/golang/cmd/spinip@latest</code> —— Go</p>
  <div class="hero-points">
    <div class="point"><span class="ic">●</span> 下载、网页、图片、模型 —— 走 CDN 的都受益</div>
    <div class="point"><span class="ic">●</span> 不改路由器，不装后台服务，跑完就退出</div>
    <div class="point"><span class="ic">●</span> 一条命令撤回，配置原样还给你</div>
  </div>
</div>

## 这条命令跑完，你手里有什么

```bash
spinip                        # 当前数据：各预设的缓存排名，瞬时回放
spinip check                  # 实测候选并给出赢家 —— 只读
spinip test cdn.jsdelivr.net  # 用 DoH 测速任意站点
sudo spinip apply             # 把赢家钉进 /etc/hosts —— 唯一一次 sudo
spinip clean                  # 全部交还给 DNS
```

- **零驻留** —— 跑一次就退出，什么都不留在后台。
- **单个静态二进制** —— strip 后约 1–2 MB（ReleaseFast）：macOS、Linux、Windows，amd64 与 arm64。
- **三种来源，一个接口** —— 官方 CDN 网段、全球 DoH 应答，或你自己写在 `spinip.json` 里的清单。

## 为什么你量到的数字就是你能留住的数字

1. **L1 —— TCP 连接。** 不花钱，而且把整个候选列表排开。
2. **L2 —— 带域名自己 SNI 的 TLS 握手。** 每个候选几 KB，而证书本身就告诉你这个边缘是否服务这个域名。
3. **L3 —— HTTP 下载。** 吞吐，排定胜负。

你的 DNS 默认答案用同样的模式一起测，作为要超越的基线。`--lite` 把每次下载封顶在头 64 KiB，给计量链路用；`--prefer` 决定谁进比赛，但从不弯折成员关系的答案；没有应答的候选按层归因——`tcp`、`tls`、`http`——每一层都指向不同的下一步。

## CI 里也能用：重度下载之前加两行

```yaml
# 放在 workflow 的重度下载之前
- run: curl -fsSL https://spinip.github.io/install.sh | sh
- run: sudo spinip apply || true   # 在 npm install / docker pull 之前
```

`apply` 是增量的：钉住仍然健康的 runner，每个厂商只花一次握手，不写 hosts，所以提权那一步在真有变化之前都是空转。

## FAQ

### 需要 root 吗？

只有写入那一步需要。`spinip`、`check`、`test` 都是只读，从不提权；`apply` 是唯一的高权限动作，只动自己的标记块，`clean` 也只删自己的标记。

### 会有东西留在后台吗？

不会。SpinIP 跑一次就退出。可选的 `service` 动词只是把计划登记到操作系统自己的服务管理器（launchd / systemd / schtasks）。

### 能测哪些厂商？

八个预设，全部来自官方免鉴权的源：Cloudflare、Fastly、CloudFront、Bunny、Gcore、Imperva、CacheFly、Azure Front Door。别的站点可以按域名测。[每家是怎么通过准入的 →](/zh/blog/2026-12-20-how-spinip-picks-cdn-presets/)

### 钉住改变了什么？

DNS 替你挑的边缘，可能正好是你网络上的慢的那个。钉住是拿这份 DNS 保证换实测速度——而 `spinip clean` 随时把保证还回来。

### 场景指南在哪读？

左边栏就是全部文章：六篇场景指南——多 CDN 调度、结算绕路、计量网络、按层归因、游戏下载提速、模型下载提速——以及背后的设计与结算笔记。
