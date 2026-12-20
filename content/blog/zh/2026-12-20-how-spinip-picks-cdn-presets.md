---
title: "八家 CDN，一道准入线"
desc: "SpinIP 怎么挑它实测的厂商：只用官方源、四条硬检查，以及每家厂商如何通过或没通过的台账。"
date: 2026-12-20
group: notes
order: 9
sub: "厂商清单是怎么挑出来的"
---

## 为什么只用官方源

SpinIP 把赢家写进 `/etc/hosts`。无论它扫的是哪个池，你都是在把真实流量导向那个池——所以候选清单必须来自厂商自己，不能来自第三方的聚合仓库。聚合仓库会漂移：网段过时，修正滞后几周，没人负责。厂商自己发布的源，是唯一背后有维护承诺的来源。

这样一来世界迅速缩小。大多数 CDN 根本不公布边缘网段。公布了的那批里，也不是每个源都可用。

## 这道线

一个厂商成为预设，要当它的源过四道检查：

1. **官方。** 发布在厂商自己的域名上，是厂商自己的产物。
2. **免鉴权。** 不要登录，不要 API key。一个每六小时自动重新验证、无人值守的工具，持有不了凭据。
3. **机器可读。** JSON 或纯 CIDR 行——解析器直接消费，不做 HTML 抓取。
4. **对着现实验证过。** 清单要和网络上实际提供的地址做比对，而且必须有一个*探针主机*：一个 DNS 答案落在公布的网段里、且它的 TLS 证书在这些边缘上应答的 hostname。基准需要一个 SNI 才能握手；没有验证过的主机，数字就是虚构的。

## 通过的八家

| 预设 | 数据源 | 形状 |
|---|---|---|
| cloudflare | `www.cloudflare.com/ips-v4` | 15 个网段 |
| fastly | `api.fastly.com/public-ip-list` | 21 个网段 |
| cloudfront | `ip-ranges.amazonaws.com/ip-ranges.json`（CLOUDFRONT 段） | 300+ 前缀 |
| bunny | `bunnycdn.com/api/system/edgeserverlist` | ~600 个单 IP |
| gcore | `api.gcore.com/cdn/public-ip-list` | ~1000 个单 IP |
| imperva | `my.imperva.com/api/integration/v1/ips` | 11 个网段 |
| cachefly | `cachefly.cachefly.net/ips/cdn.txt` | 10 个网段 |
| frontdoor | AzureFrontDoor.Frontend 服务标记（ServiceTags_Public JSON） | 126 个前缀，每周更新 |

前五家更早就进来了。后三家是这一周进来的，每个准入过程都值得一讲。

### Imperva——既是 WAF，也是 anycast 池

Imperva 不是典型的 CDN，它是挡在客户源站前面的 WAF 代理。就准入而言要紧的是：他们的集成 API 免登录地公布网段，是干净的 JSON——而且池是共享的。边缘机器为任何 Imperva 客户的 SNI 终止 TLS；拒绝发生在按客户的配置层，不在边缘。从基准的角度看，握手延迟和吞吐都是真的，两种情况都一样。它落在按客户承诺那一层，和 Bunny、Gcore 一样：某个客户健康的边缘，可能对另一个客户不应答。

### CacheFly——www 的那个坑

CacheFly 发布 `cachefly.cachefly.net/ips/cdn.txt`——十行干净的 CIDR，是这三家里最容易的源。有意思的地方在探针主机。看上去最合理的选择 `www.cachefly.com` 解析到 `199.59.148.147`——*在*公布的网段*之外*。而源自己的主机 `cachefly.cachefly.net` 解析在网内。这条教训可以推广：一定要验证探针主机的 DNS 真的落在你刚解析出来的网段里。"看着就对"的主机名，恰恰是那些跳过唯一能抓住这件事的检查的名字。

### Azure Front Door——那个不叫 IP 列表的源

微软 CDN 的"IP ranges"页面是一堆搬过家的链接；我们最先试的 JSON 链接 404。稳定的通道完全是另一回事：**服务标记**。ServiceTags_Public JSON 里带着 `AzureFrontDoor.Frontend` 标记——126 个 IPv4 前缀，每周刷新，和 Azure 防火墙工具读的是同一个文件。官方、免鉴权、机器可读：这道线过得稳稳的。

探针主机才是难的部分。十个候选的微软主机名，DNS 全部落在网段之外。`cdnportal.azurefd.net` 落在网内，但它的 TLS 握手被拒。三道关都过的那个是 `dinitelemetry.azurefd.net`：DNS 落在网内（`150.171.110.103`），`*.azurefd.net` 通配证书在每个边缘上都覆盖它，HTTP 应答的是一个真的——哪怕是 404——266 KB 响应体。漏斗量的是字节，不是状态码，所以一个带响应体的 404 也是一次 perfectly good 下载。

## 还在线外的厂商，和各自的理由

台账是产品的一部分。如果某个厂商不在预设清单里，理由在这里，公开在案：

| 厂商 | 现状 |
|---|---|
| Akamai | 没有公开的边缘表。最接近的产物 Site Shield 是给客户用的白名单产品——描述的是你的站点，不是他们的机队 |
| CDN77 | 没有专门的公开源 |
| Sucuri | 公布了 IP 列表，但不是免鉴权的机器可读源 |
| Google Cloud CDN | `goog.json` 是公开的，但覆盖整个 Google——搜索前端、GFE，全都算上，没有 Cloud-CDN 的子集；而且在我们的验证网络上，对那些网段的 TLS 探测会超时。一个天天报错的预设对谁都没帮助 |
| Tencent EdgeOne / ESA | 没有免鉴权的机器可读源 |
| QUIC.cloud | 公布了列表，但格式很脏——脆弱、近乎抓取——而且机队很小。价值边际，解析风险实在 |

## 常规规则，以及一条关于审计的教训

12 月 19 日，一次审计的结论是：全球恰好五家厂商发布官方的公开 IP 表。12 月 20 日，又有三家过了这道线。那次审计不是偷懒——是找错了地方。Azure 的源不在任何"IP ranges"页面上，它是一个防火墙产物。

所以常规规则保留，加一条修正。只有当官方源过了全部四道检查时，才加一个厂商——绝不抄第三方的聚合仓库。但当一次审计得出"再没有别人有了"这个结论时，把结论标上日期。别人的防火墙 JSON 里，永远藏着别人的边缘清单。

## 接着读

- [你的速度是一条路径，不是一个平均值](/zh/blog/2026-12-20-your-path-not-the-average/)——一次测量拿预设给的池做了什么。
- [钉住你测过的东西](/zh/blog/2026-12-20-pin-what-you-measured/)——探针主机怎么变成被钉的 hostname。

<div class="more">
  <a href="https://spinip.github.io/zh/">试试 SpinIP —— 把最快的边缘 IP 钉进 /etc/hosts</a>
</div>
