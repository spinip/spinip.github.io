---
title: "模型下载跑满带宽 —— Hugging Face 的下载域名，一条命令直接测"
desc: "站点的命令行工具从不告诉你分到了哪台边缘。这里是我们实测过的下载域名、它们由谁服务，以及一条命令怎么从你的机器上给它们排名。"
date: 2026-12-20
group: guides
order: 6
persona: |
  初级：拉模型的人，只知道慢
  高级：ML 平台 / 运维，关心整个下载队列
goal: "让读者照着表跑一次 spinip test，把模型站的下载主机钉住"
audience_now: "拉模型的人"
value: "测一次，后面排队的下载全都受益"
---

30 GB 的权重，按机房链路应该几分钟落地。结果它爬，你掐掉重试，它还是爬——同一台边缘、同一条路径。

你不用先查这次拉取用的是哪台主机：这几个下载域名我们实测过，每个一条命令。

## 一个域名一条命令，整个候选池几秒钟出来

| 站点 | 下载域名（实测可用） | 候选数 | 谁在服务 |
|---|---|---|---|
| Hugging Face | `transfer.xethub.hf.co` | 16 | CloudFront |
| Hugging Face | `cdn-lfs-us-1.hf.co` | 16 | CloudFront |
| Hugging Face | `cdn-lfs.huggingface.co` | 4 | 未识别 |

```bash
spinip test transfer.xethub.hf.co
```

每个候选都用这个域名自己的 SNI 测量：某个别的 hostname 上应答很快，什么也说明不了这个域名——证书不覆盖 SNI 时，握手会被拒。

候选数是某台机器某一天量的，你那边会不一样。

## 钉住赢家，然后开拉

```bash
sudo spinip apply
```

此后从这个域名发起的每一次拉取，都从你的机器测出来最快的那台边缘开始。钉住写在 `/etc/hosts` 里 SpinIP 自己的标记块之间，`spinip clean` 一条命令就全部还给 DNS。

## 为什么这件事在这里比别处更划算

- **拉取时间长、可以断点续传。** 一台慢边缘耗掉你几小时而不是几秒——而续传通常又落回同一台。
- **一个域名服务你排队的所有模型。** 测一次，这个主机后面的每个权重都受益。
- **换机之后重测。** 模型站会换 CDN 分支、换地址段；钉住期间 `spinip check` 每个主机只花一次握手。

## 你的站点不在表里？

开始拉取，然后看它打开的连接：

```bash
sudo lsof -i -nP | grep ESTAB
```

挑承载流量最多的那台主机，再 `spinip test <那台主机>`。

## 对你来说变了什么

- 权重按你的链路真正能跑的速度到达。
- 一个点名原因的诊断——分支变了、某段地址开始跨洋路由、某族边缘换了东家——而不是"今天模型站很慢"。
- 一条命令的归途。

相关：[游戏启动器是同一类问题，有它自己的表](/zh/blog/2026-12-20-faster-game-downloads/)。

<div class="more">
  <a href="https://spinip.github.io/zh/">试试 SpinIP —— 把最快的边缘 IP 钉进 /etc/hosts</a>
</div>
