#!/system/bin/sh
MODDIR=${0%/*}
DATA_DIR=/data/adb/ksu-timed-cmd
LOG=/data/local/tmp/ksu-timed-cmd.log

mkdir -p "$DATA_DIR/rules" "$DATA_DIR/state"

if ps -A 2>/dev/null | grep -q "[s]cheduler.sh"; then
    echo "[$(date '+%F %T')] service.sh: 已有实例，跳过" >> "$LOG"
    exit 0
fi

chmod +x "$MODDIR/scheduler.sh"
echo "[$(date '+%F %T')] service.sh 启动 scheduler" >> "$LOG"
sh "$MODDIR/scheduler.sh" >/dev/null 2>&1 &