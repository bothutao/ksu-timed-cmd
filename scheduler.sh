#!/system/bin/sh
export PATH=/system/bin:/system/xbin:/sbin:/vendor/bin:/data/adb/ksu/bin:$PATH

MODDIR=${0%/*}
DATA_DIR=/data/adb/ksu-timed-cmd
RULES_DIR="$DATA_DIR/rules"
STATE_DIR="$DATA_DIR/state"
LOG=/data/local/tmp/ksu-timed-cmd.log

mkdir -p "$RULES_DIR" "$STATE_DIR"
log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*" >> "$LOG"; }

log "scheduler started, rules=$RULES_DIR"

while true; do
    # 睡到下一个整分钟，避免 30 秒轮询在边界漏触发
    now=$(date '+%s' 2>/dev/null)
    [ -z "$now" ] && { sleep 10; continue; }
    sleep $(( 60 - now % 60 ))

    # 时间槽统一为 date 的原生格式（全部补零），param 写入时也按此格式化
    t_once=$(date '+%Y-%m-%d %H:%M')     # 2026-12-31 23:59
    t_year=$(date '+%m-%d %H:%M')        # 12-25 00:00
    t_month=$(date '+%d %H:%M')          # 15 12:00
    w=$(date '+%w'); [ "$w" = "0" ] && w=7
    t_week="$w $(date '+%H:%M')"         # 1 08:00 ... 7 08:00
    slot=$(date '+%Y-%m-%d %H:%M')

    for f in "$RULES_DIR"/*.conf; do
        [ -f "$f" ] || continue

        mode=$(sed  -n '1p' "$f" 2>/dev/null)
        param=$(sed -n '2p' "$f" 2>/dev/null)
        cmd=$(sed   -n '3p' "$f" 2>/dev/null)
        [ -z "$mode" ] && continue
        [ -z "$param" ] && continue
        [ -z "$cmd" ] && continue

        hit=0
        case "$mode" in
            once)    [ "$param" = "$t_once"  ] && hit=1 ;;
            yearly)  [ "$param" = "$t_year"  ] && hit=1 ;;
            monthly) [ "$param" = "$t_month" ] && hit=1 ;;
            weekly)  [ "$param" = "$t_week"  ] && hit=1 ;;
        esac
        [ "$hit" = "1" ] || continue

        sf="$STATE_DIR/$(basename "$f").slot"
        last=""
        [ -f "$sf" ] && last=$(cat "$sf" 2>/dev/null)
        [ "$last" = "$slot" ] && continue

        name=$(basename "$f")
        log "触发 $name [$mode|$param] cmd=$cmd"
        sh -c "$cmd" >> "$LOG" 2>&1
        log "完成 $name rc=$?"
        echo "$slot" > "$sf"
    done
done