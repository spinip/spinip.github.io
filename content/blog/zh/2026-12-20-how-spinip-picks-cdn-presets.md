---
title: "九家，一道准入线 —— 八家 CDN 与 GitHub 为什么能进"
desc: "SpinIP 会把赢家写进 /etc/hosts，所以候选清单必须来自厂商自己。四条硬检查决定谁能进来——八家 CDN 加 GitHub 过了线，没进来的厂商卡在哪一条也写在台账上。"
date: 2026-12-20
group: notes
order: 10
persona: |
  初级：想知道这工具扫的地址可不可信
  高级：要评估供应链与数据来源
goal: "让读者相信我们扫的地址清单是可信的"
audience_now: "谨慎的运维"
value: "候选清单只来自厂商自己的源，四道检查可复核"
---

一个会改你流量去向的工具，它扫的那份地址清单就是全部的信任所在。SpinIP 只从一个地方取这份清单：厂商自己公布的源——第三方的聚合仓库会漂移，修正滞后几周，没人负责。

## 四道关：官方、免登录、机器可读、对着现实验证过

1. **官方。** 发布在厂商自己的域名上，是厂商自己的产物。
2. **免鉴权。** 不要登录，不要 API key。一个每六小时自动重新验证、无人值守的工具，持有不了凭据。
3. **机器可读。** JSON 或纯 CIDR 行——解析器直接消费，不做 HTML 抓取。
4. **对着现实验证过。** 清单要和网络上实际提供的地址做比对，而且必须有一个*探针主机*：一个 DNS 答案落在公布的网段里、且它的 TLS 证书在这些边缘上应答的 hostname。没有验证过的主机，数字就是虚构的。

## 过线的八家，和它们各自的数据源

| 预设 | 数据源 | 形状 |
|---|---|---|
| cloudflare | `www.cloudflare.com/ips-v4` | 15 个网段 |
| fastly | `api.fastly.com/public-ip-list` | 21 个网段 |
| cloudfront | `ip-ranges.amazonaws.com/ip-ranges.json`（CLOUDFRONT 段） | 217 个前缀 |
| bunny | `bunnycdn.com/api/system/edgeserverlist` | ~600 个单 IP |
| gcore | `api.gcore.com/cdn/public-ip-list` | ~1000 个单 IP |
| imperva | `my.imperva.com/api/integration/v1/ips` | 11 个网段 |
| cachefly | `cachefly.cachefly.net/ips/cdn.txt` | 10 个网段 |
| frontdoor | AzureFrontDoor.Frontend 服务标记（ServiceTags_Public JSON） | 126 个前缀，每周更新 |

后三家是这一周进来的，每个准入过程都值得一讲。

### 第九家不是 CDN：GitHub

它过的也是这四道关：`api.github.com/meta` 的 `web` 段是 GitHub 自己的产物、免登录、JSON，115 条 IPv4 网段（厂商会重发，预设里存的是准入那天的快照）；探针主机 `github.com` 的 DNS 落在段内，证书在这些边缘上应答。

因为它不是 CDN，归属就按用途分：

| 子集 | 内容 |
|---|---|
| `cdn` | 上面这八家 CDN |
| `code` | github |
| `cloud` | 暂无成员（空的就写空着） |

`spinip check code` 只跑一个目标，不用等九个。

### Imperva——既是 WAF，也是 anycast 池

Imperva 不是典型的 CDN，它是挡在客户源站前面的 WAF 代理。就准入而言要紧的是：他们的集成 API 免登录地公布网段，是干净的 JSON——而且池是共享的，边缘机器为任何 Imperva 客户的 SNI 终止 TLS。它落在按客户承诺那一层，和 Bunny、Gcore 一样：某个客户健康的边缘，可能对另一个客户不应答。

### CacheFly——www 的那个坑

CacheFly 公布了十行干净的 CIDR，是这三家里最容易的源。有意思的地方在探针主机：看上去最合理的选择 `www.cachefly.com` 解析在公布的网段*之外*，而源自己的主机 `cachefly.cachefly.net` 解析在网内。这条教训可以推广：一定要验证探针主机的 DNS 真的落在你刚解析出来的网段里。"看着就对"的主机名，恰恰是那些跳过唯一能抓住这件事的检查的名字。

### Azure Front Door——那个不叫 IP 列表的源

微软 CDN 的"IP ranges"页面是一堆搬过家的链接；我们最先试的 JSON 链接 404。稳定的通道完全是另一回事：**服务标记**。ServiceTags_Public JSON 里带着 `AzureFrontDoor.Frontend` 标记——126 个 IPv4 前缀，每周刷新，和 Azure 防火墙工具读的是同一个文件。

探针主机才是难的部分：十个候选主机名，DNS 全部落在网段之外；`cdnportal.azurefd.net` 落在网内，但 TLS 握手被拒。三道关都过的那个是 `dinitelemetry.azurefd.net`：DNS 落在网内，`*.azurefd.net` 通配证书在每个边缘上都覆盖它，HTTP 应答的是一个真的——哪怕是 404——266 KB 响应体。漏斗量的是字节，不是状态码，所以一个带响应体的 404 也是一次完全合格的下载。

## 没过线的厂商，各卡在哪一道

如果某个厂商不在预设清单里，理由在这里，公开在案：

| 厂商 | 现状 |
|---|---|
| Akamai | 没有公开的边缘表。最接近的产物 Site Shield 是给客户用的白名单产品——描述的是你的站点，不是他们的机队 |
| CDN77 | 没有专门的公开源 |
| Sucuri | 公布了 IP 列表，但不是免鉴权的机器可读源 |
| Google Cloud CDN | `goog.json` 是公开的，但覆盖整个 Google，没有 Cloud-CDN 的子集；而且在我们的验证网络上，对那些网段的 TLS 探测会超时。一个天天报错的预设对谁都没帮助 |
| Tencent EdgeOne / ESA | 没有免鉴权的机器可读源 |
| QUIC.cloud | 公布了列表，但格式很脏——脆弱、近乎抓取——而且机队很小 |

## 规则没变，但审计结论要标日期

12 月 19 日，一次审计的结论是：全球恰好五家厂商发布官方的公开 IP 表。12 月 20 日，又有三家过了这道线。那次审计不是偷懒——是找错了地方。Azure 的源不在任何"IP ranges"页面上，它是一个防火墙产物。

所以常规规则保留，加一条修正：只有当官方源过了全部四道检查时，才加一个厂商——绝不抄第三方的聚合仓库。但当一次审计得出"再没有别人有了"这个结论时，把结论标上日期。别人的防火墙 JSON 里，永远藏着别人的边缘清单。

<div class="more">
  <a href="https://spinip.github.io/zh/">试试 SpinIP —— 把最快的边缘 IP 钉进 /etc/hosts</a>
</div>
