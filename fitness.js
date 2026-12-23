// 健身管理：首页直接展示 Eric / 雪韵诗 的计划，填写在卡片内展开。
(function () {
  const STORE_KEY = 'fitness_people';
  const WHO_KEY = 'fitness_who';
  const LEGACY_PROFILE_KEY = 'fitness_profile';
  const LEGACY_LOGS_KEY = 'fitness_logs';
  const PEOPLE = [
    { id: 'eric', name: 'Eric' },
    { id: 'xueyunshi', name: '雪韵诗' }
  ];
  const fitUi = {
    eric: { panel: '', date: '', hint: '' },
    xueyunshi: { panel: '', date: '', hint: '' }
  };

  function fitEsc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fitTodayKey() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function fitShiftDate(key, delta) {
    const p = String(key).split('-').map(Number);
    const d = new Date(p[0], p[1] - 1, p[2] + delta);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function fitPersonById(id) {
    for (let i = 0; i < PEOPLE.length; i++) {
      if (PEOPLE[i].id === id) return PEOPLE[i];
    }
    return null;
  }

  function fitEmptyPerson() {
    return { profile: null, logs: {} };
  }

  function fitReadStore() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      const store = raw && typeof raw === 'object' ? raw : {};
      PEOPLE.forEach(function (p) {
        if (!store[p.id] || typeof store[p.id] !== 'object') store[p.id] = fitEmptyPerson();
        if (!store[p.id].logs || typeof store[p.id].logs !== 'object' || Array.isArray(store[p.id].logs)) {
          store[p.id].logs = {};
        }
      });
      return store;
    } catch (e) {
      const store = {};
      PEOPLE.forEach(function (p) { store[p.id] = fitEmptyPerson(); });
      return store;
    }
  }

  function fitWriteStore(store) {
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
  }

  function fitMigrateLegacy() {
    if (localStorage.getItem(STORE_KEY)) return;
    let profile = null;
    let logs = {};
    try { profile = JSON.parse(localStorage.getItem(LEGACY_PROFILE_KEY) || 'null'); } catch (e) { profile = null; }
    try {
      const raw = JSON.parse(localStorage.getItem(LEGACY_LOGS_KEY) || '{}');
      logs = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    } catch (e) { logs = {}; }
    const store = {};
    PEOPLE.forEach(function (p) { store[p.id] = fitEmptyPerson(); });
    if ((profile && typeof profile === 'object') || Object.keys(logs).length) {
      const legacyName = profile && profile.name ? String(profile.name) : '';
      const targetId = legacyName === '雪韵诗' ? 'xueyunshi' : 'eric';
      const person = fitPersonById(targetId);
      store[targetId] = {
        profile: Object.assign({}, profile || {}, { name: person.name }),
        logs: logs
      };
    }
    fitWriteStore(store);
  }

  function fitEarliestLog(logs) {
    const keys = Object.keys(logs || {}).sort();
    return keys.length ? keys[0] : '';
  }

  function fitEarliestWeight(logs) {
    const keys = Object.keys(logs || {}).sort();
    for (let i = 0; i < keys.length; i++) {
      const w = Number(logs[keys[i]] && logs[keys[i]].weight);
      if (Number.isFinite(w) && w > 0) return w;
    }
    return '';
  }

  function fitEnsureMeta(id, profile, logs) {
    profile = profile && typeof profile === 'object' ? Object.assign({}, profile) : {};
    let changed = false;
    if (!profile.startWeight) {
      const start = fitEarliestWeight(logs) || profile.currentWeight || '';
      if (start) { profile.startWeight = start; changed = true; }
    }
    if (!profile.startedOn) {
      profile.startedOn = fitEarliestLog(logs) || fitTodayKey();
      changed = true;
    }
    if (changed && profile.goalType) fitWriteProfile(id, profile);
    return profile;
  }

  function fitReadProfile(id) {
    const person = fitPersonById(id);
    if (!person) return null;
    const store = fitReadStore();
    const profile = store[id] && store[id].profile;
    const logs = (store[id] && store[id].logs) || {};
    if (!profile || typeof profile !== 'object') return { name: person.name };
    return Object.assign(fitEnsureMeta(id, profile, logs), { name: person.name });
  }

  function fitWriteProfile(id, p) {
    const person = fitPersonById(id);
    if (!person) return;
    const store = fitReadStore();
    store[id].profile = Object.assign({}, p, { name: person.name });
    fitWriteStore(store);
  }

  function fitReadLogs(id) {
    const store = fitReadStore();
    return (store[id] && store[id].logs) || {};
  }

  function fitWriteLogs(id, logs) {
    if (!fitPersonById(id)) return;
    const store = fitReadStore();
    store[id].logs = logs;
    fitWriteStore(store);
  }

  function fitNum(v) {
    if (v === '' || v == null) return '';
    const n = Number(v);
    return Number.isFinite(n) ? n : '';
  }

  function fitGoalLabel(type) {
    return ({ lose: '减脂', gain: '增肌', keep: '保持体能', other: '自定义' })[type] || '未设目标';
  }

  function fitStreak(logs) {
    let key = fitTodayKey();
    if (!logs[key]) key = fitShiftDate(key, -1);
    let n = 0;
    while (logs[key]) {
      n++;
      key = fitShiftDate(key, -1);
    }
    return n;
  }

  function fitLatestWeight(logs, profile) {
    const keys = Object.keys(logs).sort();
    for (let i = keys.length - 1; i >= 0; i--) {
      const w = Number(logs[keys[i]] && logs[keys[i]].weight);
      if (Number.isFinite(w) && w > 0) return w;
    }
    const cur = Number(profile && profile.currentWeight);
    return Number.isFinite(cur) && cur > 0 ? cur : '';
  }

  function fitEmptyLog() {
    return {
      weight: '', breakfast: '', lunch: '', dinner: '', snack: '', calories: '',
      water: '', sleepHours: '', sleepQuality: '', workoutType: '', workoutMin: '', notes: ''
    };
  }

  function fitFid(personId, name) {
    return 'fit_' + personId + '_' + name;
  }

  function fitField(personId, name, label, value, type, extra) {
    extra = extra || '';
    const id = fitFid(personId, name);
    const v = value == null ? '' : value;
    if (type === 'select-goal') {
      return '<div class="fit-field"><label for="' + id + '">' + label + '</label>'
        + '<select class="fit-select" id="' + id + '">'
        + ['lose', 'gain', 'keep', 'other'].map(function (k) {
          return '<option value="' + k + '"' + (v === k ? ' selected' : '') + '>' + fitGoalLabel(k) + '</option>';
        }).join('')
        + '</select></div>';
    }
    if (type === 'select-quality') {
      const opts = [['', '未选'], ['1', '很差'], ['2', '一般'], ['3', '还行'], ['4', '不错'], ['5', '很好']];
      return '<div class="fit-field"><label for="' + id + '">' + label + '</label>'
        + '<select class="fit-select" id="' + id + '">'
        + opts.map(function (o) {
          return '<option value="' + o[0] + '"' + (String(v) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
        }).join('')
        + '</select></div>';
    }
    if (type === 'textarea') {
      return '<div class="fit-field full"><label for="' + id + '">' + label + '</label>'
        + '<textarea class="fit-textarea" id="' + id + '" ' + extra + '>' + fitEsc(v) + '</textarea></div>';
    }
    return '<div class="fit-field' + (extra.indexOf('full') !== -1 ? ' full' : '') + '"><label for="' + id + '">' + label + '</label>'
      + '<input class="fit-input" id="' + id + '" type="' + (type || 'text') + '" value="' + fitEsc(v) + '" ' + extra.replace('full', '') + '></div>';
  }

  function fitVal(personId, name) {
    const el = document.getElementById(fitFid(personId, name));
    return el ? String(el.value || '').trim() : '';
  }

  function fitTodayLine(log) {
    if (!log) return '今天还没记。';
    const bits = [];
    if (log.breakfast || log.lunch || log.dinner) {
      bits.push([log.breakfast, log.lunch, log.dinner].filter(Boolean).join(' / '));
    }
    if (log.sleepHours) bits.push('睡 ' + log.sleepHours + ' 小时');
    if (log.water) bits.push('水 ' + log.water + ' ml');
    if (log.workoutMin) bits.push('练 ' + log.workoutMin + ' 分钟');
    return bits.join(' · ') || '今天已打卡。';
  }

  function fitCloseOthers(personId) {
    PEOPLE.forEach(function (p) {
      if (p.id !== personId) {
        fitUi[p.id].panel = '';
        fitUi[p.id].hint = '';
      }
    });
  }

  function fitRerender() {
    const y = window.scrollY;
    window.renderHubMeta();
    window.scrollTo(0, y);
  }

  window.fitOpenPanel = function (personId, panel, dateKey) {
    if (!fitPersonById(personId)) return;
    fitCloseOthers(personId);
    fitUi[personId].panel = panel;
    fitUi[personId].date = dateKey || fitTodayKey();
    fitUi[personId].hint = '';
    fitRerender();
    const card = document.getElementById('fitBoard_' + personId);
    if (card) card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };

  window.fitClosePanel = function (personId) {
    if (!fitUi[personId]) return;
    fitUi[personId].panel = '';
    fitUi[personId].hint = '';
    fitRerender();
  };

  window.fitSaveProfile = function (personId) {
    const person = fitPersonById(personId);
    if (!person) return;
    const prev = fitReadProfile(personId) || {};
    const currentWeight = fitNum(fitVal(personId, 'currentWeight'));
    const startWeight = fitNum(fitVal(personId, 'startWeight')) || prev.startWeight || currentWeight;
    const profile = {
      name: person.name,
      goalType: fitVal(personId, 'goalType') || 'keep',
      goalNote: fitVal(personId, 'goalNote'),
      startWeight: startWeight,
      startedOn: prev.startedOn || fitTodayKey(),
      currentWeight: currentWeight,
      targetWeight: fitNum(fitVal(personId, 'targetWeight')),
      calorieTarget: fitNum(fitVal(personId, 'calorieTarget')),
      sleepTarget: fitNum(fitVal(personId, 'sleepTarget')),
      waterTarget: fitNum(fitVal(personId, 'waterTarget')),
      workoutTarget: fitNum(fitVal(personId, 'workoutTarget'))
    };
    fitWriteProfile(personId, profile);
    fitUi[personId].panel = '';
    fitUi[personId].hint = '目标已保存';
    fitRerender();
  };

  window.fitSaveLog = function (personId) {
    const profile = fitReadProfile(personId);
    if (!profile || !profile.goalType) { alert('请先设定目标'); return; }
    const key = fitUi[personId].date || fitTodayKey();
    const logs = fitReadLogs(personId);
    logs[key] = {
      weight: fitNum(fitVal(personId, 'logWeight')),
      breakfast: fitVal(personId, 'breakfast'),
      lunch: fitVal(personId, 'lunch'),
      dinner: fitVal(personId, 'dinner'),
      snack: fitVal(personId, 'snack'),
      calories: fitNum(fitVal(personId, 'calories')),
      water: fitNum(fitVal(personId, 'water')),
      sleepHours: fitNum(fitVal(personId, 'sleepHours')),
      sleepQuality: fitVal(personId, 'sleepQuality'),
      workoutType: fitVal(personId, 'workoutType'),
      workoutMin: fitNum(fitVal(personId, 'workoutMin')),
      notes: fitVal(personId, 'notes'),
      savedAt: Date.now()
    };
    fitWriteLogs(personId, logs);
    if (logs[key].weight) {
      profile.currentWeight = logs[key].weight;
      fitWriteProfile(personId, profile);
    }
    fitUi[personId].panel = '';
    fitUi[personId].hint = key + ' 的打卡已保存';
    fitRerender();
  };

  function fitGoalForm(personId, profile, firstTime) {
    profile = profile || {};
    return '<div class="fit-board-panel">'
      + '<div class="fit-card"><h3>' + (firstTime ? '先设定目标' : '编辑目标') + '</h3>'
      + '<div class="fit-form">'
      + fitField(personId, 'goalType', '目标类型', profile.goalType || 'lose', 'select-goal')
      + fitField(personId, 'startWeight', '开始体重 kg', profile.startWeight || profile.currentWeight || '', 'number', 'step="0.1" min="0"')
      + fitField(personId, 'currentWeight', '当前体重 kg', profile.currentWeight || '', 'number', 'step="0.1" min="0"')
      + fitField(personId, 'targetWeight', '目标体重 kg', profile.targetWeight || '', 'number', 'step="0.1" min="0"')
      + fitField(personId, 'calorieTarget', '每日热量目标 kcal', profile.calorieTarget || '', 'number', 'min="0"')
      + fitField(personId, 'sleepTarget', '每日睡眠目标 小时', profile.sleepTarget || 7.5, 'number', 'step="0.1" min="0"')
      + fitField(personId, 'waterTarget', '每日饮水目标 ml', profile.waterTarget || 2000, 'number', 'min="0"')
      + fitField(personId, 'workoutTarget', '每日运动目标 分钟', profile.workoutTarget || 40, 'number', 'min="0"')
      + fitField(personId, 'goalNote', '目标说明', profile.goalNote || '', 'textarea', 'placeholder="例如：三个月减到目标体重"')
      + '</div>'
      + '<div class="fit-actions"><button class="fit-btn fit-btn-primary" type="button" onclick="fitSaveProfile(\'' + personId + '\')">保存目标</button>'
      + (firstTime ? '' : '<button class="fit-btn fit-btn-secondary" type="button" onclick="fitClosePanel(\'' + personId + '\')">取消</button>')
      + '</div></div></div>';
  }

  function fitLogForm(personId, log, dateKey) {
    const today = fitTodayKey();
    return '<div class="fit-board-panel">'
      + '<div class="fit-card"><h3>' + (dateKey === today ? '今日打卡' : fitEsc(dateKey) + ' 的记录') + '</h3>'
      + '<div class="fit-form">'
      + fitField(personId, 'logWeight', '体重 kg', log.weight, 'number', 'step="0.1" min="0"')
      + fitField(personId, 'calories', '今日总热量 kcal', log.calories, 'number', 'min="0"')
      + fitField(personId, 'breakfast', '早餐', log.breakfast, 'text', 'placeholder="吃了什么"')
      + fitField(personId, 'lunch', '午餐', log.lunch, 'text', 'placeholder="吃了什么"')
      + fitField(personId, 'dinner', '晚餐', log.dinner, 'text', 'placeholder="吃了什么"')
      + fitField(personId, 'snack', '加餐 / 零食', log.snack, 'text', 'placeholder="可选"')
      + fitField(personId, 'water', '饮水 ml', log.water, 'number', 'min="0"')
      + fitField(personId, 'sleepHours', '睡眠小时', log.sleepHours, 'number', 'step="0.1" min="0"')
      + fitField(personId, 'sleepQuality', '睡眠质量', log.sleepQuality, 'select-quality')
      + fitField(personId, 'workoutMin', '运动分钟', log.workoutMin, 'number', 'min="0"')
      + fitField(personId, 'workoutType', '运动内容', log.workoutType, 'text', 'full placeholder="例如：力量训练 / 跑步 / 散步"')
      + fitField(personId, 'notes', '今日备注', log.notes, 'textarea', 'placeholder="身体感觉、饮食偏差、明天要注意的事"')
      + '</div>'
      + '<div class="fit-actions"><button class="fit-btn fit-btn-primary" type="button" onclick="fitSaveLog(\'' + personId + '\')">保存这一天</button>'
      + '<button class="fit-btn fit-btn-secondary" type="button" onclick="fitClosePanel(\'' + personId + '\')">收起</button>'
      + (dateKey !== today ? '<button class="fit-btn fit-btn-secondary" type="button" onclick="fitOpenPanel(\'' + personId + '\',\'log\',\'' + today + '\')">回到今天</button>' : '')
      + '</div></div></div>';
  }

  function fitHistoryHtml(personId, logs, activeKey) {
    const keys = Object.keys(logs).sort().reverse().slice(0, 14);
    if (!keys.length) return '<div class="fit-empty">还没有打卡记录。</div>';
    return '<div class="fit-history">' + keys.map(function (k) {
      const log = logs[k] || {};
      const bits = [];
      if (log.weight) bits.push(log.weight + 'kg');
      if (log.sleepHours) bits.push('睡 ' + log.sleepHours + 'h');
      if (log.workoutMin) bits.push('练 ' + log.workoutMin + ' 分钟');
      return '<div class="fit-day' + (k === activeKey ? ' active' : '') + '" onclick="fitOpenPanel(\'' + personId + '\',\'log\',\'' + k + '\')">'
        + '<div class="fit-day-date">' + fitEsc(k) + (k === fitTodayKey() ? ' · 今天' : '') + '</div>'
        + '<div class="fit-day-meta">' + fitEsc(bits.join(' · ') || '已记录') + '</div></div>';
    }).join('') + '</div>';
  }

  function fitDayNumber(startedOn) {
    if (!startedOn) return 1;
    const a = String(startedOn).split('-').map(Number);
    const b = fitTodayKey().split('-').map(Number);
    const start = new Date(a[0], a[1] - 1, a[2]);
    const now = new Date(b[0], b[1] - 1, b[2]);
    const diff = Math.round((now - start) / 86400000) + 1;
    return diff > 0 ? diff : 1;
  }

  function fitLoggedDays(logs) {
    return Object.keys(logs || {}).length;
  }

  function fitHasValue(v) {
    return !(v === '' || v == null);
  }

  function fitHasCalories(v) {
    return fitHasValue(v) && Number(v) > 0;
  }

  function fitProgressPct(profile, currentWeight) {
    const start = Number(profile && profile.startWeight);
    const target = Number(profile && profile.targetWeight);
    const cur = Number(currentWeight);
    if (!Number.isFinite(start) || !Number.isFinite(target) || !Number.isFinite(cur) || start === target) return null;
    let pct;
    if (profile.goalType === 'gain') pct = (cur - start) / (target - start) * 100;
    else pct = (start - cur) / (start - target) * 100;
    if (!Number.isFinite(pct)) return null;
    return Math.max(0, Math.min(100, Math.round(pct)));
  }

  function fitWeightChangeText(start, current) {
    const a = Number(start);
    const b = Number(current);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return '还没有体重对比';
    const diff = Math.round((b - a) * 10) / 10;
    if (diff === 0) return '和开始时一样，都是 ' + b + ' kg';
    if (diff < 0) return '从 ' + a + ' kg 到 ' + b + ' kg，少了 ' + Math.abs(diff) + ' kg';
    return '从 ' + a + ' kg 到 ' + b + ' kg，多了 ' + diff + ' kg';
  }

  function fitLine(label, value) {
    return '<div class="fit-line"><span>' + fitEsc(label) + '</span><span>' + fitEsc(value) + '</span></div>';
  }

  function fitReminders(profile, todayLog, currentWeight) {
    const items = [];
    if (!todayLog) items.push('今天还没打卡，先把体重、饮食、睡眠和运动记下来。');
    if (todayLog && !fitHasValue(todayLog.weight)) items.push('今天还没记体重。');
    if (todayLog && !fitHasValue(todayLog.sleepHours)) items.push('今天还没记睡眠。');
    if (todayLog && fitHasValue(todayLog.sleepHours) && profile.sleepTarget && Number(todayLog.sleepHours) < Number(profile.sleepTarget)) {
      items.push('睡眠还差 ' + (Math.round((Number(profile.sleepTarget) - Number(todayLog.sleepHours)) * 10) / 10) + ' 小时。');
    }
    if (todayLog && !fitHasValue(todayLog.workoutMin)) items.push('今天还没记运动。');
    if (todayLog && fitHasValue(todayLog.workoutMin) && profile.workoutTarget && Number(todayLog.workoutMin) < Number(profile.workoutTarget)) {
      items.push('运动还差 ' + (Number(profile.workoutTarget) - Number(todayLog.workoutMin)) + ' 分钟。');
    }
    if (todayLog && !fitHasCalories(todayLog.calories)) items.push('今天还没记总热量，所以还算不出剩余热量。');
    if (todayLog && fitHasCalories(todayLog.calories) && profile.calorieTarget) {
      const left = Number(profile.calorieTarget) - Number(todayLog.calories);
      if (left < 0) items.push('今天热量已超出 ' + Math.abs(left) + ' kcal。');
      else if (left <= 200) items.push('今天热量只剩 ' + left + ' kcal，晚饭要收着点。');
    }
    if (profile.targetWeight && currentWeight) {
      const gap = Math.round((Number(currentWeight) - Number(profile.targetWeight)) * 10) / 10;
      if (profile.goalType === 'lose' && gap > 0) items.push('距离目标体重还差 ' + gap + ' kg。');
      if (profile.goalType === 'gain' && gap < 0) items.push('距离目标体重还差 ' + Math.abs(gap) + ' kg。');
      if ((profile.goalType === 'lose' && gap <= 0) || (profile.goalType === 'gain' && gap >= 0)) items.push('体重已经到达目标。');
    }
    if (!items.length) items.push('今天的记录比较完整，继续保持。');
    return items;
  }

  function fitBoardHtml(person) {
    const id = person.id;
    const profile = fitReadProfile(id) || { name: person.name };
    const logs = fitReadLogs(id);
    const today = fitTodayKey();
    const ui = fitUi[id];
    const todayLog = logs[today] || null;
    const hasGoal = !!(profile && profile.goalType);
    const latestWeight = fitLatestWeight(logs, profile);
    const dayNo = fitDayNumber(profile.startedOn);
    const kept = fitLoggedDays(logs);
    const pct = fitProgressPct(profile, latestWeight);
    const calorieLeft = (todayLog && fitHasCalories(todayLog.calories) && profile.calorieTarget)
      ? (Number(profile.calorieTarget) - Number(todayLog.calories))
      : '';

    let html = '<article class="fit-board" id="fitBoard_' + id + '">'
      + '<div class="fit-board-head"><div>'
      + '<div class="fit-board-name">' + fitEsc(person.name) + '</div>'
      + '<div class="fit-board-goal">' + (hasGoal
        ? fitEsc(person.name) + ' 在' + fitEsc(fitGoalLabel(profile.goalType))
          + (profile.targetWeight ? '，目标体重 ' + profile.targetWeight + ' kg' : '')
          + (profile.goalNote ? '。' + fitEsc(profile.goalNote) : '')
        : '还没有设定目标')
      + '</div></div>'
      + '<div class="fit-pill ' + (todayLog ? 'done' : 'todo') + '">' + (todayLog ? '今日已打卡' : '今日未打卡') + '</div>'
      + '</div>';

    if (hasGoal) {
      html += '<div class="fit-progress-wrap">'
        + '<div class="fit-progress-text">今天是第 ' + dayNo + ' 天 · 已坚持 ' + kept + ' 天'
        + (pct == null ? '' : ' · 完成 ' + pct + '%') + '</div>'
        + '<div class="fit-progress-bar"><span style="width:' + (pct == null ? 0 : pct) + '%"></span></div>'
        + '</div>'
        + '<div class="fit-section-title">体重</div>'
        + '<div class="fit-lines">'
        + fitLine('目标体重', profile.targetWeight ? profile.targetWeight + ' kg' : '未设')
        + fitLine('开始 / 现在', fitWeightChangeText(profile.startWeight, latestWeight))
        + '</div>'
        + '<div class="fit-section-title">今天</div>'
        + '<div class="fit-lines">'
        + fitLine('睡眠', todayLog && fitHasValue(todayLog.sleepHours)
          ? todayLog.sleepHours + ' 小时' + (profile.sleepTarget ? ' / 目标 ' + profile.sleepTarget + ' 小时' : '')
          : '还没记' + (profile.sleepTarget ? ' · 目标 ' + profile.sleepTarget + ' 小时' : ''))
        + fitLine('运动', todayLog && fitHasValue(todayLog.workoutMin)
          ? todayLog.workoutMin + ' 分钟' + (todayLog.workoutType ? ' · ' + todayLog.workoutType : '')
            + (profile.workoutTarget ? ' / 目标 ' + profile.workoutTarget + ' 分钟' : '')
          : '还没记' + (profile.workoutTarget ? ' · 目标 ' + profile.workoutTarget + ' 分钟' : ''))
        + fitLine('今日总热量', todayLog && fitHasCalories(todayLog.calories)
          ? todayLog.calories + ' kcal' + (profile.calorieTarget ? ' / 目标 ' + profile.calorieTarget + ' kcal' : '')
          : '还没记' + (profile.calorieTarget ? ' · 目标 ' + profile.calorieTarget + ' kcal' : ''))
        + fitLine('剩余可吃热量', calorieLeft === ''
          ? '记下总热量后就能算'
          : (calorieLeft >= 0 ? '还可吃 ' + calorieLeft + ' kcal' : '已超出 ' + Math.abs(calorieLeft) + ' kcal'))
        + '</div>'
        + '<div class="fit-today-line">今日饮食：' + fitEsc(fitTodayLine(todayLog).replace(/^今天还没记。$/, '还没记')) + '</div>'
        + '<div class="fit-section-title">提醒</div>'
        + '<ul class="fit-remind' + (todayLog ? '' : '') + '">'
        + fitReminders(profile, todayLog, latestWeight).map(function (t) { return '<li>' + fitEsc(t) + '</li>'; }).join('')
        + '</ul>';
    } else {
      html += '<div class="fit-today-line">先设定目标，再开始每天打卡。</div>';
    }

    if (!hasGoal || ui.panel === 'goal') {
      html += fitGoalForm(id, profile, !hasGoal);
    } else {
      html += '<div class="fit-board-actions">'
        + '<button class="fit-btn fit-btn-primary" type="button" onclick="fitOpenPanel(\'' + id + '\',\'log\',\'' + today + '\')">' + (todayLog ? '改今天' : '记今天') + '</button>'
        + '<button class="fit-btn fit-btn-secondary" type="button" onclick="fitOpenPanel(\'' + id + '\',\'goal\')">编辑目标</button>'
        + '<button class="fit-btn fit-btn-secondary" type="button" onclick="fitOpenPanel(\'' + id + '\',\'history\')">最近记录</button>'
        + '</div>';
      if (ui.panel === 'log') {
        const dateKey = ui.date || today;
        html += fitLogForm(id, Object.assign(fitEmptyLog(), logs[dateKey] || {}), dateKey);
      } else if (ui.panel === 'history') {
        html += '<div class="fit-board-panel"><div class="fit-card"><h3>最近记录</h3>'
          + '<div class="fit-card-desc">点某一天可以回看或补记。</div>'
          + fitHistoryHtml(id, logs, ui.date)
          + '<div class="fit-actions"><button class="fit-btn fit-btn-secondary" type="button" onclick="fitClosePanel(\'' + id + '\')">收起</button></div>'
          + '</div></div>';
      }
    }

    if (ui.hint) html += '<div class="fit-ok">' + fitEsc(ui.hint) + '</div>';
    html += '</article>';
    return html;
  }

  function fitReadWho() {
    const id = localStorage.getItem(WHO_KEY) || '';
    return fitPersonById(id) ? id : '';
  }

  function fitOrderedPeople() {
    const who = fitReadWho();
    if (!who) return PEOPLE.slice();
    return PEOPLE.slice().sort(function (a, b) {
      if (a.id === who) return -1;
      if (b.id === who) return 1;
      return 0;
    });
  }

  function fitSyncWhoUi() {
    const who = fitReadWho();
    const person = fitPersonById(who);
    const btn = document.getElementById('hubWhoBtn');
    const menu = document.getElementById('hubWhoMenu');
    if (btn) btn.textContent = person ? ('我是 ' + person.name) : '我是谁';
    if (menu) {
      menu.querySelectorAll('button').forEach(function (el) {
        el.classList.toggle('active', el.getAttribute('data-who') === who);
      });
    }
  }

  window.fitToggleWhoMenu = function () {
    const menu = document.getElementById('hubWhoMenu');
    if (menu) menu.classList.toggle('open');
  };

  window.fitChooseWho = function (id) {
    if (!fitPersonById(id)) return;
    localStorage.setItem(WHO_KEY, id);
    const menu = document.getElementById('hubWhoMenu');
    if (menu) menu.classList.remove('open');
    window.renderHubMeta();
    window.scrollTo(0, 0);
  };

  window.renderHubMeta = function () {
    fitMigrateLegacy();
    fitSyncWhoUi();
    const root = document.getElementById('hubPeople');
    if (!root) return;
    root.innerHTML = fitOrderedPeople().map(fitBoardHtml).join('');
  };

  window.renderFitness = function () {
    window.renderHubMeta();
  };

  fitMigrateLegacy();
})();
