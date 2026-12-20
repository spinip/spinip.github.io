---
title: "游戏更新，跑出你带宽该有的速度"
desc: "启动器选了个服务器，给你一个数字，却从不告诉你是哪台边缘。找到下载主机，用它自己的 SNI 赛马，把赢家钉住——同一个更新，按你付钱的速度到。"
date: 2026-12-20
group: guides
order: 5
---

40 GB 的补丁，按你的带宽应该十分钟下完。结果它要四十分钟，于是你去泡了杯咖啡。

你早知道为什么一直没去修：启动器从不告诉你它选了哪台服务器；别的服务器你看不见；而你够得着的那些通常没问题——只是没分给你。

字节其实就摆在同一个域名的另一台边缘上。把它找出来，五分钟。

## 找出启动器到底在从哪台主机拉

开始下载，然后看它打开的连接：

```bash
# macOS / Linux，下载进行时
sudo lsof -i -nP | grep ESTAB
```

```powershell
# Windows：资源监视器 → 网络，或者
Get-NetTCPConnection -State Established | Select-Object RemoteAddress, OwningProcess
```

启动器通常用好几台主机：一台放清单，一台放字节。挑承载流量最多的那台。

## 确认它由 CDN 支撑，并看是谁在服务

```bash
curl -sI https://<下载主机>/ | head -20
# cf-ray → Cloudflare · x-served-by / x-cache → Fastly · x-amz-cf-id → CloudFront
```

```bash
spinip test <下载主机> --yml
```

```yaml
on: ["cloudflare", "fastly"]
```

这行 `on` 是成员关系答案——哪些厂商服务这个域名——在完整候选池上算出来，而不是在你解析器恰好给你的那一支上。

## 用它自己的边缘赛马

```bash
spinip test <下载主机>
```

每个候选都用这个域名自己的 SNI 测量。这一条决定整次测量的意义：某个别的 hostname 上应答很快，什么也说明不了这个域名——证书不覆盖 SNI 时，握手会被拒。要测你真正会用的那个主机名。

## 钉住赢家，把下载续上

```bash
sudo spinip apply
```

字节现在来自你的机器测出来最快的那台边缘。钉住写在 `/etc/hosts` 里 SpinIP 自己的标记块之间，所以 `spinip clean` 一条命令就全部还给 DNS——这个实验随时离结束只差一条命令。

## 你拿到什么

- 启动器的流量，走它自己域名上测得最快的边缘。
- 一个点名原因的诊断，而不是一个症状：域名换到了另一支 CDN、某段地址开始跨洋路由、某族边缘换了东家。
- 一条命令的归途。

给大型启动器生态做一个词的预设已经排进路线。每个都要先各自验证——每个游戏的下载域名、服务它的 CDN、会应答的 SNI——因为预设施诺，诺要有证据。在它们落地之前，上面这四步就是全部工作。

下一篇：[拉模型是另一类人的活，有它自己的指南](/zh/blog/2026-12-20-faster-model-downloads/)。

<div class="more">
  <a href="https://spinip.github.io/zh/">试试 SpinIP —— 把最快的边缘 IP 钉进 /etc/hosts</a>
</div>
