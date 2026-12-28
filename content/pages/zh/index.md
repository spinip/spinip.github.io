---
title: "网络慢？换IP速度飙10倍。"
desc: "一键优选最快IP：在你自己的机器上把每个候选真下一遍，把最快的那台钉进 /etc/hosts。实测带宽最高飙 11.5 倍。零驻留，单个小体积二进制。"
---

<div class="hero">
  <h1>网络慢？换IP速度飙10倍。<br /><span class="accent">一键优选最快IP</span></h1>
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
# 阶梯：从你所在的那一级开始，往上每一级覆盖更多名字
spinip speedtest cdn.jsdelivr.net  # 这个站点，从我这里有多快？
spinip apply cdn.jsdelivr.net       # 把这一个名字钉到它最快的边缘
spinip apply hf                     # 把这个服务被访问到的每个名字钉住
spinip apply cloudflare             # 一台边缘，钉给这家 provider 回答的每个名字
spinip apply                        # 整套：底表的每个名字、每个服务、你原先钉过的

# 其余的
spinip domains              # 有哪些可以加速，归谁
spinip check                # 实测各家 CDN 的边缘 —— 只读
spinip host                 # 现在钉着什么
spinip clean                # 全部交还给 DNS
spinip service start        # 每 6 小时刷新一次
spinip plan github          # 只量，把块写成文件：/etc/hosts 不动
spinip install              # 把那个文件装进去，一条命令
```

- **默认零驻留** —— 跑一次就退出；`service start` 才会向系统登记一个每 6 小时重测的计划，那时才有一个常驻进程。
- **单个小体积二进制** —— strip 后 macOS 1.1 MB、Linux 1.5 MB（ReleaseFast）：
  macOS、Linux、Windows，amd64 与 arm64。Linux 那份是静态链接，不依赖任何 libc。
- **三种来源，一个接口** —— 官方 CDN 网段、全球 DoH 应答，或你自己写在 `spinip.json` 里的清单。
- **量的是真实内容** —— 每一家都量自己边缘上的一个文件（Cloudflare 的字节生成器、PyPI 的索引、CloudFront 上的脚本、Bunny 的演示文件），而不是厂商的首页。Imperva 是 WAF，对爬虫不给正文 ⇒ 它的带宽仍是 `unknown` —— 并如实说。
- **钉的是主机名** —— hosts 的一行只说一个名字，所以 `spinip apply github.com` 把边缘写给 `github.com`。CDN 自己的站点（`speed.cloudflare.com`）不是钉的目标：钉它加速不了你访问的任何东西。

## 为什么你量到的数字就是你能留住的数字

1. **L1 —— TCP 连接。** 不花钱，而且把整个候选列表排开。
2. **L2 —— 带域名自己 SNI 的 TLS 握手。** 每个候选几 KB，而证书本身就告诉你这个边缘是否服务这个域名。
3. **L3 —— HTTP 下载。** 吞吐，排定胜负。

你的 DNS 默认答案用同样的模式一起测，作为要超越的基线。`--lite` 把每次下载封顶在头 64 KiB，给计量链路用；`--prefer` 决定谁进比赛，但从不弯折成员关系的答案；没有应答的候选按层归因——`tcp`、`tls`、`http`——每一层都指向不同的下一步。

## CI 里也能用：重度下载之前加两行

```yaml
# 放在 workflow 的重度下载之前
- run: curl -fsSL https://spinip.github.io/install.sh | sh
# docker pull 走 daemon，吃得到这份 /etc/hosts；
# 容器里的 npm install 吃不到（Docker 另行生成并挂载 hosts）
- run: sudo spinip apply || true
```

不带名字的 `apply` 会重测这台 runner 已经钉住的主机名，并刷新它们的钉 —— 候选池是解析器给的地址加上真正服务这个域名的 CDN 边缘，所以钉住的那台退化时会被换掉。它是增量的：钉住仍然健康的 runner，每个主机名只花一次握手，不写 hosts，所以提权那一步在真有变化之前都是空转。

## 同一份代码，从你自己的程序里调

spinip 是个 CLI，但它背后的测量是一个带 C ABI 的库 —— 于是 SQLite、DuckDB，
或者你自己的程序都能驱动它：

```sh
sqlite3 :memory: ".load ./spinip.so" \
  "create virtual table e using spinip_edges;
   select rank, ip, round(mbps, 2), colo from e where host = 'cdn.jsdelivr.net';"

duckdb --unsigned -c ".load ./spinip.duckdb_extension" \
  "select rank, ip, round(mbps, 2), colo from spinip_edges('cdn.jsdelivr.net');"
```

库在进程内跑的是 CLI 自己那条路，所以一条查询与一行终端输出，对数字的说法
永远一致。

## FAQ

### 需要 root 吗？

只有写入那一步需要。`spinip`、`check`、`test` 都是只读，从不提权；`apply` 是唯一的高权限动作，只动自己的标记块，`clean` 也只删自己的标记。

### 会有东西留在后台吗？

默认不会：SpinIP 跑一次就退出。`service` 动词存在但**默认不启用**——`service start` 才会向 launchd / systemd / schtasks 登记一个每 6 小时重测的计划，那时才有一个常驻进程。

### 能测哪些厂商？

九个预设：八家 CDN（Cloudflare、Fastly、CloudFront、Bunny、Gcore、Imperva、CacheFly、Azure Front Door）加 GitHub，全部来自官方免鉴权的源。别的站点可以按域名测。[每家是怎么通过准入的 →](/zh/blog/2026-12-20-how-spinip-picks-cdn-presets/)

### 一台地址能服务我所有 Cloudflare 的域名吗？

能 —— 这才是「整个站快」与「一页快」的区别。hosts 的一行只说一个名字，所以
`spinip apply --site example.com` 会读页面、取出它指向的主机名、留下同一张边缘
网服务的那些，然后每个名字各自钉到最快的边缘。一台 Cloudflare 边缘承载它所有
Cloudflare 域名：`cdnjs.cloudflare.com` 走一个连它 DNS 答案里都没有的地址，
回来的是同样那 166 993 字节。Fastly 与 Azure Front Door 同样。GitHub 不行 ——
`objects.githubusercontent.com` 走 `github.com` 的地址回来是 404（不同的池、
不同的内容）⇒ 那些名字各自钉。

### 能不能先看看它会写什么，再决定写不写？

能 —— `spinip plan` 量的东西与 `spinip apply` 完全一样，但一个字都不写。那个块
可以打印、存下、读完、改过，再一条命令装上去（不再量一遍）：

```sh
spinip plan github   # 把它会写的块写成文件
sudo spinip install  # 把那个文件装上去 —— 一条命令
```

那个块放在 `~/.local/cache/spinip/hosts.txt`（扫描缓存旁边）。`--out <path>`
可以换地方。

### 我该钉哪些名字？

从你所在的那一级开始。往上每一级覆盖更多名字，也更慢：

| 命令 | 覆盖什么 | 代价 |
|---|---|---|
| `spinip speedtest <域名>` | 一个站点，只量不写 | ~10 秒 |
| `spinip apply <域名>` | 那一个名字，单独量 | ~10 秒 |
| `spinip apply <服务>` | 一个服务的每个名字 —— `hf`、`github`、`jsdelivr`、`cdnjs`、`steam`、`epic`、`riot` | ~30 秒 |
| `spinip apply <provider>` | 底表里归这家 provider 的每个名字 | ~1 分钟 |
| `spinip apply` | 底表、每个服务、加上你原先钉过的 | ~5 分钟 |

而**你真正在用的那些名字**是你自己写的：

```json
{ "accelerate": ["github.com", "cdn.jsdelivr.net", "mycompany.com"] }
```

```sh
spinip --config spinip.json apply
```

### `spinip apply cloudflare` 做了什么？

它给 Cloudflare 量一台边缘 —— 从你这条网络看最快的那台 —— 然后钉给 Cloudflare
回答的每个名字。那正是那些 CF 优选 IP 工具的形状：一台地址，一堆名字。

差别在于多了一步它们跳过的检查：每个名字都拿它自己的 SNI 去握手，逐个问那台
边缘认不认得这个名字 —— 不认的不钉；而只有当这台边缘赢过解析器本来会给的那个
地址时才钉。你点名的域名（`spinip apply github.com`）走的是另一条路：自己的
DNS 答案、自己的比赛。

### 名字清单从哪来？

来自仓里的一张表（`src/domains.tsv`）：一行一个名字、一个 tab、归它的
provider —— 每一行都是解析这个域名再把地址读回来归的类（那些热门域名里，答案
落在某家 provider 公布网段内的那些）。

`spinip domains` 打出这张表；自己的表换上去：`spinip --domains <file> apply`。

### 钉的是哪些名字？

内置集合是一份服务列表，每个服务一个名字一个名字地钉 —— hosts 的一行只说一个
名字：

| 服务 | 被访问到的名字 |
|---|---|
| github | `github.com`、`objects.githubusercontent.com`、`codeload.github.com` |
| hf | `huggingface.co`、`transfer.xethub.hf.co`、`cdn-lfs-us-1.hf.co` |
| jsdelivr | `cdn.jsdelivr.net` |
| cdnjs | `cdnjs.cloudflare.com` |
| steam | `steamcdn-a.akamaihd.net` |
| epic | `download.epicgames.com` |
| riot | `riotgames.com` |

每个名字各自量，所以哪个名字自己有更快的边缘就拿哪个 —— 一个服务的另一扇门
不会被强行按到第一扇门的那台边缘上（对那个名字可能慢得多）。`spinip site`
打出这份列表；点名一个（`spinip apply hf`）就只钉那一个服务。

### 钉的是哪个名字？

是你点名的那个：`spinip apply github.com` 去比那些真正服务 `github.com` 的边缘
—— 解析器自己给的地址，加上真正承载它的那些 CDN 的边缘，归属用这个主机名自己的
SNI 探出来 —— 把赢家写给 `github.com`。

早先的版本钉的是 CDN 自己的站点（`speed.cloudflare.com`、`www.fastly.com`、
`bunny.net`）。hosts 的一行只说一个名字，而这些名字是测速站和公司站点：钉它们
一点正常流量都加速不了。`spinip check <provider>` 仍然量 CDN —— 只是不再写 hosts。

### 钉住改变了什么？

DNS 替你挑的边缘，可能正好是你网络上的慢的那个。钉住是拿这份 DNS 保证换实测速度——而 `spinip clean` 随时把保证还回来。

两点要说清：**已经在下的下载不会被打断**，重连才走钉住的那台；**自己的 API 域名建议别钉**——钉一个边缘等于放弃 anycast 的故障转移，那种场景用 `spinip test <域名>` 看归属就够。

它也只管**你到边缘这一段**：源站本身慢、边缘回源慢，都不在它的测量范围里。

### 有的边缘一点带宽都给不了 —— 那一栏为什么写 `unknown`？

因为**没有东西可下**。测速是对边缘的真下载：TLS 握手可以成功，然后边缘回 403、
一个跳转、或者一个没有正文的 200 —— 于是没有吞吐可报，这与吞吐为零不是一回事。
所以那一格写 `unknown`，不写 `0.0`。

实践中九家预设有两家属这一类：**imperva**（它本身是 WAF —— 对像爬虫的东西
不给正文）与 **cachefly**（边缘回 200 但正文是空的）。其余七家都能测出带宽。

这两家的排名说的是**握手延迟** —— 哪台边缘答得快，不是哪台下载快。给预设配
一条固定的下载路径，边缘也许会给那一条；GitHub 就是配成功的（`/spinip/spinip`），
路径就写在预设旁边，好改。

### 为什么 best 那行没有带宽，alt 那行却有？

复验时会**重新量一遍**，那一轮可能没有任何边缘给正文。alt 上的数字来自**上一次**
扫描 —— 它是缓存里的值，而且它仍然是那一刻那条边缘的事实。所以诚实的读法是：
原来最快的那条这次没答应，而别的也没量出来。

### 这个倍数换台机器还成立吗？

**11.5 倍**那一跑是 bunny：带宽 **3.5 → 40.4 Mb/s**、握手 **171 ms → 18.5 ms**（11.5 倍带宽、9 倍延迟），在 GitHub Actions 的 runner 上量到的。家宽那次是 4.3 倍，jsDelivr 那次 1.25 倍——**倍数取决于 DNS 给了你哪台、那一分钟的网络什么样**。spinip 只对自己的路径说话，不承诺倍数。

### 测一次要下多少东西？会不会被限流？

每个候选都会真下一次（几 MB）——这是吞吐量的唯一测法，也意味着边缘侧可能看到突发流量。计量链路加 `--lite`：每次下载封顶 64 KiB，一轮 3.5 MB 内。

### 量出来的边缘比我的 DNS 默认还慢 —— spinip 还会钉吗？

看是哪个轴更慢，工具会说是哪一个。钉是拿解析器的保证去换实测的速度 ⇒ 只有**这次
传输更快**时才值得钉 ✓。握手是每个请求都要付的，带宽只在真有字节要搬时才算数 ⇒
两者按**一次一兆的参考传输**加起来 ✓。晚 154 ms 应答、但下载快 7 倍的边缘，一兆
仍然送得更快（1.09 s 对 6.13 s）⇒ 钉 ✓；两个轴都更差的 ⇒ 不钉 ✓，并说清为什么 ✓：

```
frontdoor — top 7 edge IPs
  the dns default is faster (11.3 vs 10.3 Mb/s)
```

结论行每次都把整个权衡摆出来 ✓：

```
⚡ best vs dns default · tls 2.2× slower (288 vs 134 ms) · bandwidth 7.4× more (10.5 vs 1.4 Mb/s) · a 1 MB transfer takes 1.09 s vs 6.13 s
```

有的轮次能量到比默认快的边缘，有的轮次量不到 ✓ —— 那是测量在说话 ✓，不是对这家
厂商的判决 ✓。

### 场景指南在哪读？

左边栏就是全部文章：六篇场景指南——多 CDN 调度、结算绕路、计量网络、按层归因、游戏下载提速、模型下载提速——以及背后的设计与结算笔记。
