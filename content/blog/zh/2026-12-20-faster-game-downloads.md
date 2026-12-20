---
title: "游戏与模型下载提速"
desc: "启动器和模型站都从 CDN 下载，但从不告诉你分到了哪个边缘。找到域名、用它自己的 SNI 赛马、钉住赢家，随时可撤。"
date: 2026-12-20
group: guides
order: 5
sub: "启动器、CDN，和分给你的那个边缘"
---

游戏启动器和模型站把字节放在多宿主端点后面：Steam、Epic、Riot 和 Hugging Face 都从 CDN 取数据。启动器选一个服务器、给你看个速度，但不会告诉你它分给你的那个边缘对你这条线路是不是好。通常它没问题；碰上它不行的那些晚上，多等一会儿也不是办法——字节多半就摆在同一个域名的另一个边缘上，把这件事查清楚需要几分钟。

五步，全都在本机。

## 1 —— 找到下载域名

开始下载，然后列出它打开的连接：

```bash
# macOS / Linux，下载进行时
sudo lsof -i -nP | grep ESTAB
```

```powershell
# Windows：资源监视器 -> 网络，或者：
Get-NetTCPConnection -State Established | Select-Object RemoteAddress, OwningProcess
```

重复出现的那个主机名就是你的下载域名。启动器常常用好几个——一个清单主机放元数据，一个内容主机放字节——所以要看承载流量最多的那个，而不是第一个出现的。

## 2 —— 确认这个域名由 CDN 支撑

```bash
curl -sI https://<下载主机>/ | head -20
```

响应头会点名 CDN：`cf-ray` 是 Cloudflare，`x-served-by` / `x-cache` 是 Fastly，`x-amz-cf-id` 是 CloudFront，其他家看 `via` 和 `x-cache`。SpinIP 也能告诉你，而且上下文更多：

```bash
spinip test <下载主机> --yml
```

```yaml
on: ["cloudflare", "fastly"]
```

这行 `on` 就是成员关系答案——哪些厂商服务这个域名——在完整候选池上算出来，而不是在你解析器恰好给你的那一支上。

## 3 —— 用它自己的边缘赛马

```bash
spinip test <下载主机>
```

每个候选都用这个域名自己的 SNI 测量。这一条决定了整次测量的意义：某个别的 hostname 上应答很快，什么也说明不了这个域名——证书不覆盖 SNI 时，握手会被拒。要测你真正会用的那个主机名。

## 4 —— 钉住赢家

```bash
sudo spinip apply
```

然后把下载续上。字节现在来自你的机器测出来最快的那个边缘。因为钉住写在 `/etc/hosts` 里 SpinIP 自己的标记块之间，`spinip clean` 一条命令就全部还给 DNS——这个实验随时离结束只差一条命令。

## 5 —— 把诊断留下来

下一次下载爬行时，同样的五步花一分钟就能点名原因：域名换到了另一支 CDN 调度、某段地址开始跨洋路由、某族边缘换了东家。"启动器慢"会变成一个具体、可复核的事实。

## 策展的启动器预设

给大型启动器生态做一个词的预设（Steam、Epic、Riot、Hugging Face）已经排进路线。每个都要先各自验证——每个游戏的下载域名、服务它的 CDN、会应答的 SNI——因为预设施诺，诺需要自己的证据。在它们落地之前，上面那五步就是全部工作。

## 你拿到什么

- 启动器和模型下载，走它们自己域名上测得最快的边缘。
- 一个点名原因的诊断，而不是一个症状。
- 一条命令就能还给 DNS。

## 接着读

- [你的速度是一条路径，不是一个平均值](/zh/blog/2026-12-20-your-path-not-the-average/)——任何一次排名背后的多 CDN 视图。
- [钉住你测过的东西](/zh/blog/2026-12-20-pin-what-you-measured/)——钉住改变了什么、留下了什么。

<div class="more">
  <a href="https://spinip.github.io/zh/">试试 SpinIP —— 把最快的边缘 IP 钉进 /etc/hosts</a>
</div>
