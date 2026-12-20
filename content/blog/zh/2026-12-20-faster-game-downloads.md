---
title: "游戏更新跑满带宽 —— 这几个下载域名，一条命令直接测"
desc: "启动器从不告诉你分到了哪台边缘。这里是我们实测过的下载域名、它们由谁服务，以及一条命令怎么从你的机器上给它们排名。"
date: 2026-12-20
group: guides
order: 5
persona: |
  初级：玩家，更新慢，不懂 DNS
  高级：折腾党，想知道启动器到底走哪台
goal: "让读者照着表跑一次 spinip test，把下载主机的最快边缘钉住"
audience_now: "玩家"
value: "同一个补丁，跑出你带宽该有的速度"
---

40 GB 的补丁，按你的带宽应该十分钟下完，结果要四十分钟。你不用猜启动器选了哪台——这几个下载域名我们实测过，每个一条命令。

## 一个域名一条命令，整个候选池几秒钟出来

| 平台 | 下载域名（实测可用） | 候选数 | 谁在服务 |
|---|---|---|---|
| Steam | `steamcdn-a.akamaihd.net` | 8 | 未识别 |
| Epic | `download.epicgames.com` | 15 | CloudFront |
| Riot | `riotgames.com` | 2 | Cloudflare |

```bash
spinip test steamcdn-a.akamaihd.net
```

每个候选都用这个域名自己的 SNI 测量：某个别的 hostname 上应答很快，什么也说明不了这个域名——证书不覆盖 SNI 时，握手会被拒。

候选数是某台机器某一天量的，你那边会不一样。这正是重点：你量的是你自己的路径。

## 钉住赢家，把下载续上

```bash
sudo spinip apply
```

字节现在来自你的机器测出来最快的那台边缘。钉住写在 `/etc/hosts` 里 SpinIP 自己的标记块之间，`spinip clean` 一条命令就全部还给 DNS。

## 你的启动器不在表里？

开始下载，然后看它打开的连接：

```bash
# macOS / Linux，下载进行时
sudo lsof -i -nP | grep ESTAB
```

挑承载流量最多的那台主机，再 `spinip test <那台主机>`。

## 对你来说变了什么

- 启动器的流量，走它自己域名上测得最快的边缘。
- 一个点名原因的诊断，而不是一个症状：域名换到了另一支 CDN、某段地址开始跨洋路由、某族边缘换了东家。
- 一条命令的归途。

给大型启动器生态做一个词的预设已经排进路线。每个都要先各自验证——每个游戏的下载域名、服务它的 CDN、会应答的 SNI——因为预设施诺，诺要有证据。在它们落地之前，上面这张表就是全部工作。

下一篇：[拉模型是另一类人的活，有它自己的表](/zh/blog/2026-12-20-faster-model-downloads/)。

<div class="more">
  <a href="https://spinip.github.io/zh/">试试 SpinIP —— 把最快的边缘 IP 钉进 /etc/hosts</a>
</div>
