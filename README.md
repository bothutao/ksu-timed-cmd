# ksu-timed-cmd

KernelSU 定时命令模块。按**年月日 / 每年 / 每月 / 每周**四种模式，到指定时间点以 root 执行 shell 命令，自带 WebUI 调参。

> ⚠️ 以 root 执行你写的命令，只加自己信任的规则。

## 安装

1. 下载 [Releases](../../releases) 里的 zip
2. KernelSU 管理器 → 模块 → 从本地安装
3. 重启，打开模块 WebUI 添加规则

## 用法

WebUI 里选模式、填时间、写命令、保存即可，实时生效不用重启。

| 模式 | 时间格式 | 例子 |
|---|---|---|
| 一次性 | `年-月-日 时:分` | `2026-12-31 23:59` |
| 每年 | `月-日 时:分` | `12-25 00:00` |
| 每月 | `日 时:分` | `15 12:00` |
| 每周 | `星期 时:分`（1=周一 … 7=周日） | `1 08:00` |

命令示例：`reboot`、`sync`、`echo hi >> /data/local/tmp/x.log`

## 日志

```sh
cat /data/local/tmp/ksu-timed-cmd.log
```

有 `触发` 和 `完成 rc=0` 就是跑成功了。

## 目录

- 模块文件：`/data/adb/modules/ksu-timed-cmd/`
- 规则数据：`/data/adb/ksu-timed-cmd/rules/`（一条规则一个 `.conf`，升级模块不丢）

## 赞助

本模块基于 MIT 协议免费开源，赞助完全自愿，不影响你使用、修改、分发本项目的任何权利，也不附带任何额外服务或授权。

如果它帮你省了点事，欢迎请作者喝杯咖啡：

<img width="1037" height="1037" alt="28155" src="https://github.com/user-attachments/assets/3038ddbe-be5c-4263-bdad-7c5881f6ea8b" />
