# 移动端媒体嗅探器

单文件油猴脚本：在手机上打开网页播放视频，自动抓取 m3u8 / mp4 / webm 链接，解析清晰度并持久化成队列；关掉页面、关掉浏览器都不丢，最后在面板里多选、复制链接或批量下载。

## 解决什么

- 抓取：hook fetch、XMLHttpRequest.open、PerformanceObserver，再扫 video/audio/source 标签；iframe 里抓到的链接转给顶层页面统一入队。
- 解析：抓到 m3u8 立即请求播放列表，拆出 master 的各档清晰度（带宽/分辨率/编码）、时长、分片数、是否 AES 加密；同一 master 的变体自动去重。master 本身不带时长，脚本会再拉一次最高档的播放列表补上；那一发没成功就每 2.5 秒挑一条补，直到拿到为止。直链 mp4 先用播放器解出来的值；页面没播放过的取文件头里 moov 的 mvhd 读时长（只取前 128 KB，Range 被拒就整段取），不按分片数瞎凑。
- 留存：队列写进脚本存储（能拿到 `chrome.storage.local` 就用它，跨源同一份；没有再退 `GM_setValue`，最后才退 localStorage），页面关闭后仍在。抓到但没解析完的条目会保持「待解析」，下次任意页面载入脚本时接着解析。多个标签页各持一份队列时按条目合并、取信息更全的那份，谁的时长、档位、标题都不会被另一页的旧快照冲掉。
- 使用：右下角悬浮球打开底部抽屉，三个页签「本页 / 队列 / 设置」；多选后底部出现批量操作条（全选、复制链接、下载所选、删除所选）。
- 解析：m3u8 抓到就请求播放列表，列出档位（分辨率/带宽）、时长、分片数、是否 AES 加密；多档时可在条目里选下载哪一档。
- 下载：mp4/webm 直链一键交给浏览器；m3u8 点「下载」后由脚本自动开一个后台页，在那里并发拉分片、按需 AES-128 解密、TS 重封装成真 MP4 再落盘。关掉原网页不影响下载，进度会同步回面板。
- 命名：先按这条视频自己的身份找名字——X 把 media id 写在 poster 的 URL 上（`amplify_video_thumb/<id>`），与播放列表里的 `amplify_video/<id>` 同值，顺着它找回这条视频所在的推文，取正文。沉浸式视频页（`/status/<id>/mediaViewer`）一条推文都不渲染，抓取那一刻从播放器容器上把这条推文的 permalink 记下来，之后按 permalink 取 `og:description` 里的正文；正文被登录墙挡住（年龄限制内容）时退到 `og:title` 的作者名，正文后来拿到了会顶掉作者名；同一篇帖子还没抓到 permalink 的旧条目，等这条视频再被抓到时自动补上，补不到就用这个页面自己的地址（mediaViewer 页本身就是那一篇的播放视图，地址里带着它的 id），之后按同一个 media id 的其它条目共用标题。取正文时按 `credentials: omit` 请求：带上站点 cookie 会拿到 300 KB 的 SPA 空壳，里面没有 og 标签；而且 X 对这两种页面不带 `Vary`，带 cookie 拿到的那份会被 HTTP 缓存按地址复用，所以这一路要 `cache: no-store`，否则换上正确的请求也是白搭（改完实测占位名从 24 条降到 1 条）。一页挂着好几条视频时不看整页标题（那种标题只对得上其中一条），整页标题已经落在三条以上互不相干的条目上时也会被撤掉，退回各自的作者名或域名标签，等本条正文来换。取正文失败按 1、2、4、8 分钟退避重试，不会每三秒再打一次；请求发出去之后页面被关掉，那一条也不会卡在「已试过」的状态里，一分钟后再来。`tweet_video` 的 GIF 没有 media id，就用文件名里的哈希分组：一条推文里十几个 GIF 因此各有各的名字，不会全部叫同一句正文。找不到才看 og:title / JSON-LD / h1 / 页面标题，这些都不像话（有的是作者昵称、有的是 React 组件名、有的是「你的主页时间线」这类导航标题）就退到页面描述。文件名再加清晰度后缀（如「第 3 讲 720p.mp4」），重名自动加 (2)。
- 加密：AES-128 优先走 WebCrypto，http:// 站点没有 crypto.subtle 时退纯 JS 解密，同样能合并。
- 投递：可选填 Gopeed 地址与 Token，把链接连同 Referer / UA 直接 POST 给 Gopeed（安卓 Gopeed 开远程 API 即可）。

| 本页面板 | 多选批量 | 设置 | 顶部模式 | 队列（深色） |
|---|---|---|---|---|
| ![本页](docs/screenshots/sheet-light.png) | ![多选](docs/screenshots/sheet-select.png) | ![设置](docs/screenshots/sheet-settings.png) | ![顶部](docs/screenshots/sheet-top.png) | ![队列](docs/screenshots/queue-dark.png) |

面板默认走浏览器顶层弹出层（popover），网站的广告浮层即使把 z-index 顶到 2147483647、或者后插入 DOM，也压不到它上面；全屏播放切换后会重新把自己提回最上层。

## 安装

1. 在浏览器里装脚本管理器（Tampermonkey 或 Violentmonkey）。
2. 新建脚本，把 media-sniffer.user.js 全文粘进去保存；或直接把文件拖进管理器。
3. 打开任意网页，右下角出现蓝色悬浮球即安装成功。菜单里也有「打开媒体面板 / 扫描本页媒体 / 清空本页记录」。

| 平台 | 浏览器 | 说明 |
|---|---|---|
| 桌面 | Chrome / Edge / Vivaldi | 主要开发与验证环境 |
| 安卓 | Firefox for Android 120+ | 可装 Tampermonkey 5.5+（Violentmonkey 需 121+），手机端首选 |
| 安卓 | 自带扩展支持的 Chromium 分支（Quetta、Lemur 等） | 取决于该浏览器能否安装脚本管理器，需要自测 |
| iOS | Safari + Userscripts 类扩展 | 未实测；无 GM_* 时退 localStorage，file:// 下可能不可用 |

安卓 Chrome 官方版不支持扩展，脚本管理器装不上；这不是脚本能绕过的限制。

## 用法

- 悬浮球上的数字是队列条数；点开是面板。本页一条都没有、队列里却有东西时，面板直接停在「队列」，不用先看到一页空白再自己切。
- 「本页」按当前页面的 origin + pathname 过滤；SPA 路由切换后属于新页面。队列页顶部的「清空」把整个队列删掉。
- 勾选任意条目，底部出现批量条：
  - 全选：当前页签内全选/取消。
  - 复制链接：把所选 URL 一行一条复制走，方便丢给外部下载器或脚本。
  - 下载所选：直链逐个交给浏览器下载；HLS 条目全部标成待下载，由后台页按顺序逐个下载。关掉本页照常跑完。
  - 删除所选。
- 单条操作：mp4/webm 有「下载 / 复制 / 分享」；m3u8 有「下载 / 复制链接 / 分享」，多档时先选档位。
- 设置里的「导出队列」把全部条目复制成 JSON，便于备份。

## m3u8 怎么落地

浏览器不会把 HLS 播放列表变成视频文件，所以脚本自己拉分片：点「下载」后并发取片、解密、把 TS 重封装成 MP4，再交给浏览器下载。体积受「单个文件上限」约束。分片源的长尾延迟很重，单片请求失败或超时会自己重试三次再算失败，否则一部几百片的剧集总会被其中一片拖垮。

下载跑在一个独立的后台页里而不是你正在看的页面上。点下载时脚本会在**同一个站点、同一个路径**上开一个带 `?mms-worker=1` 的页面，由它根据队列里的下载标记干活（脚本猫的存储按源隔离，任务页必须和原网页同源才看得到队列）；面板头部的「任务页」按钮可以把它叫到前台；这个页面与原网页互不关联（`noopener`），关掉原网页、切到别的页都不会中断下载。后台页在 25 秒内有心跳时不会再开第二个；从面板重新点下载会复用已有的后台页。想彻底停下，把那个后台页关掉，再在条目上点一次下载重来。

任务页是一份下载清单：上半部分是正在下载的条目（百分比进度、已完成片数、体积、实时速度、清晰度，带「取消」），下半部分是下载记录（按时间倒序，最近 50 条，失败的显示原因并带「重试」）。只抓链接、从没点过下载的条目不在这里出现。

不想在本页合并（超大文件、直播、带独立音轨的流）时，还有三种外部落地方式：

1. 复制链接，交给支持 HLS 的下载器：Gopeed、RayBurst（Aria2 Next）、yt-dlp、N_m3u8DL-RE。
2. 「分享」把链接发给手机上的下载 App。
3. 设置里开启「发送到 Gopeed」，条目上会出现「发 Gopeed」按钮，脚本会 POST 到 http://<地址>/api/v1/tasks，请求里带 req.extra.header 的 Referer 与 UA。

安卓 Gopeed 配置：设置 → 高级 → 通信协议改成 TCP，端口 9999，设置 API Token，重启生效；脚本里填 http://127.0.0.1:9999（同机）或局域网地址。桌面 Gopeed 填 http://127.0.0.1:9999。连接失败时脚本会给出 HTTP 状态码。

需要 Cookie 的站点，Gopeed 侧还要单独配置 Cookie；脚本只带 Referer/UA。

## 设置项

| 键 | 默认 | 作用 |
|---|---|---|
| enabled | 开 | 总开关，关掉后不再记录 |
| captureM3u8 | 开 | 抓 HLS 播放列表 |
| captureMp4 | 开 | 抓 mp4/webm/mov 直链 |
| autoResolve | 开 | 抓到 m3u8 立即解析（并发 2） |
| minDuration | 15 秒 | 解析后短于该时长的条目自动丢弃，用来跳过贴片广告；0 关闭 |
| maxQueue | 300 | 队列上限，超出从最早一条开始丢 |
| maxMergeMB | 400 | 单个下载文件的体积上限；超过就停下并提示改用 Gopeed，避免手机内存被拖死 |
| saveSubs | 开 | 合并完成后顺带把 EXT-X-MEDIA 字幕另存为同名 .vtt |
| showBubble | 开 | 关掉悬浮球，只能从菜单打开面板 |
| forceTop | 开 | 强制置顶：面板放进浏览器顶层弹出层，压住网站广告与遮挡。不支持 popover 的浏览器自动退回最高 z-index |
| panelPos | 底部 | 面板从屏幕底部或顶部滑出；顶部模式适合底部被广告条占住的站点 |
| theme | 跟随系统 | 深色 / 浅色 / 跟随系统 |
| gopeedEnabled | 关 | 显示「发 Gopeed」按钮 |
| gopeedUrl | http://127.0.0.1:9999 | Gopeed 地址 |
| gopeedToken | 空 | Gopeed API Token |

## 已知限制

- DRM（Widevine / FairPlay / PlayReady）不处理，任何扩展都拿不到可解密的分片。
- blob: 与 data: 来源抓不到；MSE 播放器（hls.js）会把分片吃进 blob，只能靠它请求的 m3u8 入队。
- HLS 合并在后台页的内存里完成，体积约等于成片大小；长视频（几百 MB 以上）请用 Gopeed 等外部下载器，或调高单个文件上限但要知道内存代价。
- 后台页必须开着才能下载：它是个普通标签页，别手动关掉；手机浏览器切到后台太久可能被系统回收，这时下载会中断，重新点一次下载会接着来（已下载的分片不会复用，会从头拉）。同一个设备上只复用同一个后台页，不会每点一次多开一份。
- 跨域请求在纯 fetch 路径下带不了 credentials 与 Referer（浏览器会直接判失败），脚本管理器提供 GM_xmlhttpRequest 时才带 Referer；两者都没有时，需要 Referer 防盗链的源会解析失败，条目停在「解析失败」，可以改用 Gopeed 投递。
- 安卓 ScriptCat 1.5.2 实测不向页面暴露任何 GM_* API（连 GM_setValue 都没有），脚本改为直接调 `chrome.storage.local`：队列跨域名、跨标签页都是同一份，清站点数据或换源都不会丢。只有既没有 GM 又拿不到扩展存储时才退回 localStorage，那时队列跟着当前站点的存储走。
- 合并输出：TS 分片用 mux.js 重封装成真 MP4（h264 + aac 两轨，安卓相册能认）；fMP4（有 EXT-X-MAP）直接拼 init + 分片。封装失败时退回拼原始 .ts，并提示改用 Gopeed。
- fMP4 播放列表里 #EXT-X-MAP 指向的初始化段（`/vid/<codec>/0/0/<res>/xxx.mp4`，通常不到 1 KB、只有 ftyp+moov）会被直接丢掉：它单独下下来是播不了的坏文件。X 上那些「0 时长、点开没画面」的条目就是这么来的。
- 分离音轨（EXT-X-MEDIA 的 AUDIO 组单独给音轨）不在脚本内合并：单路输出只有画面，文件名会带「无音轨」，这种源建议发 Gopeed / N_m3u8DL-RE。字幕会另存 .vtt，不会烧进视频。
- 直播流（没有 EXT-X-ENDLIST、分片不断增长）不能合并，只保留链接。
- AES-128 优先 WebCrypto，http:// 页面（没有 crypto.subtle）退纯 JS 解密；SAMPLE-AES 与 DRM 不支持。
- 跨域直链用 a[download] 可能退化成导航（新标签打开），这与站点响应头有关，脚本拦不住。
- 同一 id 的条目被几个标签页各持一份时，合并只补缺失字段、且只在同为 HLS 或同为直链之间进行：把播放列表的时长/分片数套到直链文件上，会得到几百上千秒的假时长。
- 直链 mp4 的时长取自文件头 moov：文件头里没有 moov（少数把 moov 放在末尾的编码）时读不到，条目就留空，不会显示成 0 或瞎凑的数。
- 解析槽只有两个，请求挂住会让后面的条目排队不动；脚本对每个请求自己掐了超时（扩展不回调也认），解析槽另有 90 秒判死兜底。
- 片源站点对单次请求有长尾：同一批 255 片里总有几片要三十秒以上甚至直接超时，脚本对单片重试三次；仍然失败的会整片报错，需要重新点下载（已下的分片不复用）。
- 前台页与后台页会同时看到同一条任务：下载进度按时间戳合并（新进度压旧的），并且同一条正在被别的页面下载时不再起第二份，避免同一条跑两遍、落出 `(2).mp4`。
- 队列存在脚本管理器里：同一浏览器、同一管理器共享；无痕模式可能不落盘。
- 面板依赖 Shadow DOM；极老的 WebView 不支持。
- 顶层弹出层需要 Chromium 114+ / Firefox 125+ / Safari 17+；更老的浏览器退化成 z-index 置顶，广告若用了同级的最高 z-index 仍可能压住，可在设置里把面板位置切到顶部避开底部广告条。
- iOS 未实测。

## 开发

    npm test          # 35 个单测：m3u8 与分片列表解析、EXT-X-MEDIA、密钥/IV、AES-128-CBC、命名、URL 分类（含初始化段过滤）与推文/GIF 分组、mp4 头读时长、时长、推文正文与作者名的提取、mediaViewer 页地址回推 permalink
    npm run test:ui   # 无头 Chrome：抓取 + 解析 + 刷新持久化 + 后台页下载 + 5 张截图（需要 google-chrome、python3）
    npm run test:e2e  # 走 CDP：真点一次下载，再关掉原网页，断言后台页把文件下完
    npm run neo:inject  # 把本机脚本注入 neo（:99 上的 BrowserOS）里的脚本猫域，改完再跑一次即可
    npm run neo:e2e     # 在 neo 里开夹具页、真实点击下载、读任务页列表，验任务页显示的是真东西

test:ui 会在 test/shots/ 生成截图，并断言：抓到 HLS、解析出 2 档、刷新后队列还在、面板 3 条、卡片高度被压矮且显示视频名、「清空」清得空、本页为空时自动切到队列、触控目标 ≥44px、批量条与设置页正常、宿主在顶层弹出层里、模拟顶到 2147483647 的广告层压不住面板（关掉 forceTop 时能压住，作为对照）、多标签页合并后不丢时长与档位、同组条目共享标题、导航标题不被当成视频名、直链时长听播放器的、每个视频按自己的 media id 取名。

端到端合并有两条：

- test/hls-merge.html 抓本地 master.m3u8（两档，高档 AES-128 加密），选最高档拉 4 个分片、解密、合并，把结果的 SHA-256 与明文 expected.bin 对比必须一致；夹具由 test/fixtures/make-hls.mjs 生成。
- test/hls-merge.html?fixture=ts 抓 test/fixtures/ts（ffmpeg 生成的真 TS，h264+aac，3 片 3 秒），合并后断言 MP4 结构（ftyp / moov / mdat / trak×2 / avc1 / mp4a）与体积区间；夹具由 test/fixtures/make-ts.mjs 生成，重跑字节一致。

- test/store-merge.html 多个标签页各写一份队列，验证合并后不互相覆盖、已清空的条目不复活、站点名不当作标题、纯数字文件名标出站点、同 id 的旧拷贝补不回 0 时长、同组条目共享标题、导航标题不当作视频名。
- test/group-title.html 时间线上两条推文各带一个视频，验证按 poster 上的 media id 各取自己那条推文的正文，而不是整页共用一个标题。
- test/mp4-duration.html 直链 mp4 原本按分片数凑出 5691.7 秒，播放器报出 74.5 秒后要盖掉它；单测另外用最小 mp4 头验证 mvhd 解析。
- test/resolve-duration.html 抓一个没有 EXTINF 的 master，验证脚本会再拉一次档位播放列表把时长补齐。
- test/x-naming.html 复刻 X 的视频页结构（h1 是组件名、播放器 aria-label 是「嵌入式视频」、正文在 tweetText 里），验证取的是正文而不是这两个假标题。
- test/mediaviewer.html 复刻沉浸式视频页（一页两条视频、没有任何 article 与 tweetText），验证按 media id 从播放器容器上对出各自的 permalink，以及登录墙文本不会被当成正文。
- test/worker-merge.html 以 ?mms-worker=1 载入脚本，预置一条待下载的真 TS 流，验证后台页把条目下完、清掉下载标记、落盘文件名带 .mp4。
- test/worker-resolve.html 预置一条卡在「待解析」的 m3u8，验证页面重载后会把没解析完的条目接着解析（2 档、状态 ready）。
- test/e2e-worker.mjs 用 CDP 打开 test/e2e.html，真点一次面板上的下载按钮，等后台页起来后把原网页关掉，再断言后台页仍把文件下完（58183 字节、.mp4、时间戳已写）。这条覆盖「关掉网页下载不中断」这个核心承诺。
- test/neo-inject.mjs 把 media-sniffer.user.js 作为一条 `mms-dev` 用户脚本写进 neo 的脚本猫域（`chrome.userScripts`，MAIN world），改完源码跑一次即生效，不必发版、不必在手机上装。
- test/neo-e2e.mjs 在这个环境里开本地夹具页、用真实鼠标事件点一次下载、再读任务页的列表，断任务页列出这条下载并最终显示「已完成」，再断解析失败的条目在任务页里写明原因。手机上的 CDP 通道不稳定，日常迭代用这条。

两条夹具都需要 `node test/fixtures/make-hls.mjs` / `node test/fixtures/make-ts.mjs` 重新生成（生成物已入库，一般不用动）。

脚本本身无构建步骤，单文件直接跑；改完先 node --check media-sniffer.user.js。

## 目录

| 路径 | 内容 |
|---|---|
| media-sniffer.user.js | 全部实现（抓取、解析、队列、面板、Gopeed 投递） |
| test/parse.test.mjs | 解析层单测 |
| test/ui-smoke.mjs | 无头 Chrome 功能 + UI 冒烟 |
| test/functional.html | 功能冒烟页（真实 fetch 触发抓取） |
| test/store-merge.html | 多标签页共享队列的合并页 |
| test/resolve-duration.html | master 无时长时补拉档位播放列表的页 |
| test/x-naming.html | X 视频页命名回归页 |
| test/mediaviewer.html | X 沉浸式视频页：media id → permalink |
| test/group-title.html | 时间线多视频时按 media id 各取自己推文标题的回归页 |
| test/mp4-duration.html | 直链 mp4 时长以播放器为准的回归页 |
| test/ts-duration.html | TS 分片 PTS 重叠时时长是否正确的页 |
| test/ui-smoke.html | UI 冒烟页（注入假数据，可切主题/页签/多选，可模拟广告遮挡） |
| test/hls-merge.html | 端到端合并页（本地 HLS 夹具，?fixture=ts 走真 TS 分支） |
| test/worker-merge.html | 后台页下载页（?mms-worker=1 载入，预置一条待下载条目） |
| test/worker-resolve.html | 后台页解析页（预置一条未解析的 m3u8，重载后应解析完） |
| test/e2e.html | 关掉网页仍下载的端到端页 |
| test/e2e-worker.mjs | CDP 端到端：点下载、关原网页、断言后台页下完 |
| test/fixtures/ | 夹具与其生成脚本（make-hls.mjs 假 TS+AES，make-ts.mjs 真 TS，make-head.mjs 最小 mp4 头） |
| docs/screenshots/ | README 用的面板截图 |

## 许可

MIT

