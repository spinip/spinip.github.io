---
title: "模型下载跑满带宽 —— 字节其实就在你旁边"
desc: "模型站的权重走 CDN，而命令行工具从不告诉你分到了哪台边缘。找到主机，用它自己的 SNI 赛马，钉住赢家——测一次，你后面排队的下载全都受益。"
date: 2026-12-20
group: guides
order: 6
---

30 GB 的权重，按机房链路应该几分钟落地。结果它爬，你掐掉重试，它还是爬——同一台边缘、同一条路径、同一个结果。

你早知道为什么一直没去修：站点的命令行工具选了一台主机却从不告诉你是哪台；而重试，只是把同一个问题再问解析器一遍。

权重其实就摆在同一个域名的另一台边缘上。测一次就解决——而且同一个站上的所有模型都走这个域名，所以你排队的下载一次全修好。

## 找出这次拉取实际在用的主机

开始下载，然后看它打开的连接：

```bash
# macOS / Linux，下载进行时
sudo lsof -i -nP | grep ESTAB
```

```powershell
# Windows
Get-NetTCPConnection -State Established | Select-Object RemoteAddress, OwningProcess
```

这些工具（`hf download`、`git lfs`、`ollama pull`、容器拉取）通常把元数据和字节分开。挑承载流量最多的那台主机。

## 确认它由 CDN 支撑，并看是谁在服务

```bash
curl -sI https://<下载主机>/ | head -20
```

```bash
spinip test <下载主机> --yml
```

```yaml
on: ["cloudflare", "fastly"]
```

这行 `on` 在完整候选池上回答——到底哪些厂商服务这个域名——而不是在你解析器给你的那一支上。

## 用它自己的边缘赛一次马

```bash
spinip test <下载主机>
```

每个候选都用这个域名自己的 SNI 测量。这一条决定整次测量的意义：某个别的 hostname 上应答很快，什么也说明不了这个域名——证书不覆盖 SNI 时，握手会被拒。

## 钉住赢家，然后开拉

```bash
sudo spinip apply
```

此后从这个域名发起的每一次拉取，都从你的机器测出来最快的那台边缘开始。钉住写在 `/etc/hosts` 里 SpinIP 自己的标记块之间，`spinip clean` 一条命令就全部还给 DNS。

## 为什么这件事在这里比别处更划算

- **拉取时间长、可以断点续传。** 一台慢边缘耗掉你几小时而不是几秒——而续传通常又落回同一台。
- **一个域名服务你排队的所有模型。** 测一次，这个主机后面的每个权重都受益。
- **换机之后重测。** 模型站会换 CDN 分支、换地址段；钉住期间 `spinip check` 每个主机只花一次握手。

## 你拿到什么

- 权重按你的链路真正能跑的速度到达。
- 一个点名原因的诊断——分支变了、某段地址开始跨洋路由、某族边缘换了东家——而不是"今天模型站很慢"。
- 一条命令的归途。

相关：[游戏启动器是同一类问题，流程不同](/zh/blog/2026-12-20-faster-game-downloads/)。

<div class="more">
  <a href="https://spinip.github.io/zh/">试试 SpinIP —— 把最快的边缘 IP 钉进 /etc/hosts</a>
</div>
