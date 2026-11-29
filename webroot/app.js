const RULES_DIR = "/data/adb/ksu-timed-cmd/rules";
const STATE_DIR = "/data/adb/ksu-timed-cmd/state";
let editingFile = null;   // null=新增；字符串=正在编辑的文件名

/* ========== 底层 ========== */

function shell(cmd) {
    try {
        const r = ksu.exec(cmd);                 // 同步接口
        return r == null ? "" : String(r);
    } catch (e) {
        console.error("exec error:", e);
        return "";
    }
}

function b64(str) {
    const bytes = new TextEncoder().encode(str);
    let s = "";
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s);
}

/* ========== 规则读写（sed 单行读取） ========== */

function listRuleFiles() {
    // ksu.exec 多行输出会被截断，用 tr 把换行压成 | 变单行
    const out = shell(`ls "${RULES_DIR}" 2>/dev/null | tr '\\n' '|'`);
    return out.split("|")
        .map(s => s.trim())
        .filter(s => /^\d+\.conf$/.test(s))
        .sort();
}

function readRule(file) {
    return {
        mode:  shell(`sed -n '1p' "${RULES_DIR}/${file}"`).replace(/\n$/, ""),
        param: shell(`sed -n '2p' "${RULES_DIR}/${file}"`).replace(/\n$/, ""),
        cmd:   shell(`sed -n '3p' "${RULES_DIR}/${file}"`).replace(/\n$/, "")
    };
}

function writeRule(file, mode, param, cmd) {
    const content = mode + "\n" + param + "\n" + cmd + "\n";
    const encoded = b64(content);
    shell(`mkdir -p "${RULES_DIR}"; printf '%s' '${encoded}' | base64 -d > "${RULES_DIR}/${file}"`);
    // 回读校验
    const check = shell(`sed -n '1p' "${RULES_DIR}/${file}"`).replace(/\n$/, "");
    return check === mode;
}

function deleteRule(file) {
    shell(`rm -f "${RULES_DIR}/${file}"`);
    shell(`rm -f "${STATE_DIR}/${file}.slot"`);
}

function nextRuleId() {
    const files = listRuleFiles();
    let max = 0;
    files.forEach(f => {
        const n = parseInt(f.replace(".conf", ""), 10);
        if (!isNaN(n) && n > max) max = n;
    });
    return String(max + 1).padStart(3, "0") + ".conf";
}

/* ========== 界面：参数输入渲染 ========== */

function renderParamInputs(mode, value) {
    const row = document.getElementById("paramRow");
    const v = (value || "").trim();

    if (mode === "once") {
        // param: YYYY-MM-DD HH:MM
        row.innerHTML = `<input id="p1" type="date" value="${v.slice(0,10)}">
                         <input id="p2" type="time" value="${v.slice(11,16)}">`;
    } else if (mode === "yearly") {
        // param: MM-DD HH:MM
        row.innerHTML = `<input id="p1" type="text" placeholder="MM-DD" value="${v.slice(0,5)}" style="flex:1">
                         <input id="p2" type="time" value="${v.slice(6,11)}">`;
    } else if (mode === "monthly") {
        // param: DD HH:MM
        const day = v.split(" ")[0] || "";
        const hm  = v.split(" ")[1] || "";
        row.innerHTML = `<input id="p1" type="number" min="1" max="31" placeholder="日 1-31" value="${day}">
                         <input id="p2" type="time" value="${hm}">`;
    } else if (mode === "weekly") {
        // param: D HH:MM  （D=1..7，1=周一，7=周日）
        const wd = v.split(" ")[0] || "";
        const hm = v.split(" ")[1] || "";
        row.innerHTML = `<select id="p1">${[1,2,3,4,5,6,7].map(d =>
            `<option value="${d}" ${String(d)===wd?"selected":""}>${["周一","周二","周三","周四","周五","周六","周日"][d-1]}</option>`
        ).join("")}</select>
        <input id="p2" type="time" value="${hm}">`;
    }
}

/* ========== 界面：规则列表 ========== */

function loadRules() {
    const files = listRuleFiles();
    const box = document.getElementById("ruleList");
    if (files.length === 0) {
        box.innerHTML = "<div class='msg'>暂无规则</div>";
        return;
    }
    let html = "";
    files.forEach((file, i) => {
        const r = readRule(file);
        html += `
            <div class="rule-item">
                <div class="content">
                    <span class="id">#${i + 1} · ${file}</span><br>
                    [${r.mode}] ${r.param}<br>${r.cmd}
                </div>
                <button onclick="editRule('${file}')">编辑</button>
                <button class="danger" onclick="delRule('${file}')">删除</button>
            </div>`;
    });
    box.innerHTML = html;
}

function editRule(file) {
    editingFile = file;
    const r = readRule(file);
    document.getElementById("mode").value = r.mode;
    document.getElementById("cmd").value = r.cmd;
    renderParamInputs(r.mode, r.param);
    document.getElementById("formTitle").textContent = `编辑规则 ${file}`;
    document.getElementById("msg").textContent = "";
}

function delRule(file) {
    if (!confirm(`删除规则 ${file}？`)) return;
    deleteRule(file);
    if (editingFile === file) resetForm();
    loadRules();
}

function resetForm() {
    editingFile = null;
    document.getElementById("mode").value = "once";
    document.getElementById("cmd").value = "";
    renderParamInputs("once", "");
    document.getElementById("formTitle").textContent = "新增规则";
    document.getElementById("msg").textContent = "";
}

/* ========== 参数组装：统一补零成 scheduler 期望格式 ========== */

function buildParam(mode) {
    const p1 = (document.getElementById("p1")?.value || "").trim();
    const p2 = (document.getElementById("p2")?.value || "").trim();

    if (mode === "once") {
        if (!p1 || !p2) return null;              // date: YYYY-MM-DD，time: HH:MM
        return `${p1} ${p2}`;                     // YYYY-MM-DD HH:MM
    }
    if (mode === "yearly") {
        const m = p1.match(/^(\d{1,2})-(\d{1,2})$/);
        if (!m || !p2) return null;
        const mm = String(m[1]).padStart(2, "0");
        const dd = String(m[2]).padStart(2, "0");
        if (+mm < 1 || +mm > 12 || +dd < 1 || +dd > 31) return null;
        return `${mm}-${dd} ${p2}`;               // MM-DD HH:MM
    }
    if (mode === "monthly") {
        const d = parseInt(p1, 10);
        if (!d || d < 1 || d > 31 || !p2) return null;
        return `${String(d).padStart(2, "0")} ${p2}`;  // DD HH:MM
    }
    if (mode === "weekly") {
        const d = parseInt(p1, 10);
        if (!d || d < 1 || d > 7 || !p2) return null;
        return `${d} ${p2}`;                      // D HH:MM（D 不补零，与 %w 转换一致）
    }
    return null;
}

/* ========== 保存 ========== */

function saveRule() {
    const mode = document.getElementById("mode").value;
    const cmd  = document.getElementById("cmd").value.trim();
    if (!cmd) { msg("命令不能为空"); return; }

    const param = buildParam(mode);
    if (!param) { msg("时间格式不完整或非法"); return; }

    const file = editingFile || nextRuleId();
    if (!writeRule(file, mode, param, cmd)) {
        msg("保存失败：请确认 /data/adb/ksu-timed-cmd/rules 可写");
        return;
    }
    msg(editingFile ? `已更新 ${file}` : `已新增 ${file}`);
    resetForm();
    loadRules();
}

function msg(t) { document.getElementById("msg").textContent = t; }

/* ========== 初始化 ========== */

document.getElementById("mode").addEventListener("change", e => {
    renderParamInputs(e.target.value, "");
});
resetForm();
loadRules();
