// 健身管理：Eric / 雪韵诗 两人各自的目标与每日打卡。数据只存在浏览器 localStorage。
(function () {
  const STORE_KEY = 'fitness_people';
  const LEGACY_PROFILE_KEY = 'fitness_profile';
  const LEGACY_LOGS_KEY = 'fitness_logs';
  const PEOPLE = [
    { id: 'eric', name: 'Eric' },
    { id: 'xueyunshi', name: '雪韵诗' }
  ];
  let fitPersonId = null;
  let fitEditDate = null;
  let fitShowProfile = false;
  let fitSavedHint = '';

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

  function fitCurrentPerson() {
    return fitPersonById(fitPersonId);
  }

  function fitReadProfile() {
    const person = fitCurrentPerson();
    if (!person) return null;
    const store = fitReadStore();
    const profile = store[person.id] && store[person.id].profile;
    if (!profile || typeof profile !== 'object') return { name: person.name };
    return Object.assign({}, profile, { name: person.name });
  }

  function fitWriteProfile(p) {
    const person = fitCurrentPerson();
    if (!person) return;
    const store = fitReadStore();
    store[person.id].profile = Object.assign({}, p, { name: person.name });
    fitWriteStore(store);
  }

  function fitReadLogs() {
    const person = fitCurrentPerson();
    if (!person) return {};
    const store = fitReadStore();
    return store[person.id].logs || {};
  }

  function fitWriteLogs(logs) {
    const person = fitCurrentPerson();
    if (!person) return;
    const store = fitReadStore();
    store[person.id].logs = logs;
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

  function fitPersonSummary(id) {
    const person = fitPersonById(id);
    if (!person) return '还没有建立档案';
    const store = fitReadStore();
    const bucket = store[id] || fitEmptyPerson();
    const profile = bucket.profile;
    const logs = bucket.logs || {};
    if (!profile || !profile.goalType) return '还没有设定目标';
    const today = fitTodayKey();
    const streak = fitStreak(logs);
    if (logs[today]) return '今日已打卡 · 连续 ' + streak + ' 天';
    return '今日还没打卡 · 连续 ' + streak + ' 天';
  }

  window.fitSelectPerson = function (id) {
    const person = fitPersonById(id);
    if (!person) return false;
    if (fitPersonId !== id) {
      fitPersonId = id;
      fitEditDate = null;
      fitShowProfile = false;
      fitSavedHint = '';
    }
    return true;
  };

  window.fitCurrentName = function () {
    const person = fitCurrentPerson();
    return person ? person.name : '健身';
  };

  window.renderHubMeta = function () {
    fitMigrateLegacy();
    const eric = document.getElementById('hubFitEric');
    const xue = document.getElementById('hubFitXue');
    if (eric) eric.textContent = fitPersonSummary('eric');
    if (xue) xue.textContent = fitPersonSummary('xueyunshi');
  };

  function fitField(id, label, value, type, extra) {
    extra = extra || '';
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

  function fitVal(id) {
    const el = document.getElementById(id);
    return el ? String(el.value || '').trim() : '';
  }

  window.fitSaveProfile = function () {
    const person = fitCurrentPerson();
    if (!person) { alert('请先选择一个人'); return; }
    const profile = {
      name: person.name,
      goalType: fitVal('fitGoalType') || 'keep',
      goalNote: fitVal('fitGoalNote'),
      currentWeight: fitNum(fitVal('fitCurrentWeight')),
      targetWeight: fitNum(fitVal('fitTargetWeight')),
      calorieTarget: fitNum(fitVal('fitCalorieTarget')),
      sleepTarget: fitNum(fitVal('fitSleepTarget')),
      waterTarget: fitNum(fitVal('fitWaterTarget')),
      workoutTarget: fitNum(fitVal('fitWorkoutTarget'))
    };
    fitWriteProfile(profile);
    fitShowProfile = false;
    fitSavedHint = '目标已保存';
    renderFitness();
    if (typeof renderHubMeta === 'function') renderHubMeta();
  };

  window.fitOpenProfile = function () {
    fitShowProfile = true;
    renderFitness();
  };

  window.fitCloseProfile = function () {
    fitShowProfile = false;
    renderFitness();
  };

  window.fitPickDate = function (key) {
    fitEditDate = key;
    fitSavedHint = '';
    renderFitness();
  };

  window.fitSaveLog = function () {
    const profile = fitReadProfile();
    if (!profile || !profile.goalType) { alert('请先设定目标'); return; }
    const key = fitEditDate || fitTodayKey();
    const logs = fitReadLogs();
    logs[key] = {
      weight: fitNum(fitVal('fitLogWeight')),
      breakfast: fitVal('fitBreakfast'),
      lunch: fitVal('fitLunch'),
      dinner: fitVal('fitDinner'),
      snack: fitVal('fitSnack'),
      calories: fitNum(fitVal('fitCalories')),
      water: fitNum(fitVal('fitWater')),
      sleepHours: fitNum(fitVal('fitSleepHours')),
      sleepQuality: fitVal('fitSleepQuality'),
      workoutType: fitVal('fitWorkoutType'),
      workoutMin: fitNum(fitVal('fitWorkoutMin')),
      notes: fitVal('fitNotes'),
      savedAt: Date.now()
    };
    fitWriteLogs(logs);
    if (logs[key].weight) {
      profile.currentWeight = logs[key].weight;
      fitWriteProfile(profile);
    }
    fitSavedHint = key + ' 的打卡已保存';
    renderFitness();
    if (typeof renderHubMeta === 'function') renderHubMeta();
  };

  function fitProfileForm(profile, firstTime) {
    const person = fitCurrentPerson();
    profile = profile || {};
    return '<div class="fit-card">'
      + '<h3>' + (firstTime ? '先设定目标' : '编辑目标') + '</h3>'
      + '<div class="fit-card-desc">' + fitEsc(person ? person.name : '') + ' 的目标可以随时改，后面每天按这些数字对照打卡。</div>'
      + '<div class="fit-form">'
      + fitField('fitGoalType', '目标类型', profile.goalType || 'lose', 'select-goal')
      + fitField('fitCurrentWeight', '当前体重 kg', profile.currentWeight || '', 'number', 'step="0.1" min="0"')
      + fitField('fitTargetWeight', '目标体重 kg', profile.targetWeight || '', 'number', 'step="0.1" min="0"')
      + fitField('fitCalorieTarget', '每日热量目标 kcal', profile.calorieTarget || '', 'number', 'min="0"')
      + fitField('fitSleepTarget', '每日睡眠目标 小时', profile.sleepTarget || 7.5, 'number', 'step="0.1" min="0"')
      + fitField('fitWaterTarget', '每日饮水目标 ml', profile.waterTarget || 2000, 'number', 'min="0"')
      + fitField('fitWorkoutTarget', '每日运动目标 分钟', profile.workoutTarget || 40, 'number', 'min="0"')
      + fitField('fitGoalNote', '目标说明', profile.goalNote || '', 'textarea', 'placeholder="例如：三个月减到目标体重，晚饭后散步 40 分钟"')
      + '</div>'
      + '<div class="fit-actions"><button class="fit-btn fit-btn-primary" type="button" onclick="fitSaveProfile()">保存目标</button>'
      + (firstTime ? '' : '<button class="fit-btn fit-btn-secondary" type="button" onclick="fitCloseProfile()">取消</button>')
      + '</div></div>';
  }

  function fitHistoryHtml(logs, activeKey) {
    const keys = Object.keys(logs).sort().reverse().slice(0, 14);
    if (!keys.length) return '<div class="fit-empty">还没有打卡记录。填完今天的数据后点保存。</div>';
    return '<div class="fit-history">' + keys.map(function (k) {
      const log = logs[k] || {};
      const bits = [];
      if (log.weight) bits.push(log.weight + 'kg');
      if (log.calories) bits.push(log.calories + 'kcal');
      if (log.sleepHours) bits.push('睡 ' + log.sleepHours + 'h');
      if (log.workoutMin) bits.push('练 ' + log.workoutMin + ' 分钟');
      return '<div class="fit-day' + (k === activeKey ? ' active' : '') + '" onclick="fitPickDate(\'' + k + '\')">'
        + '<div class="fit-day-date">' + fitEsc(k) + (k === fitTodayKey() ? ' · 今天' : '') + '</div>'
        + '<div class="fit-day-meta">' + fitEsc(bits.join(' · ') || '已记录') + '</div></div>';
    }).join('') + '</div>';
  }

  window.renderFitness = function () {
    fitMigrateLegacy();
    const root = document.getElementById('fitnessPage');
    if (!root) return;
    const person = fitCurrentPerson();
    if (!person) {
      root.innerHTML = '<div class="fit-empty">请先从主页选择一个人。</div>';
      return;
    }
    const profile = fitReadProfile();
    const logs = fitReadLogs();
    const today = fitTodayKey();
    if (!fitEditDate) fitEditDate = today;

    if (!profile || !profile.goalType || fitShowProfile) {
      root.innerHTML = '<div class="fit-head"><div><div class="fit-title">' + fitEsc(person.name) + ' 的健身计划</div>'
        + '<div class="fit-sub">先设定目标，之后每天回来记录饮食、睡眠和运动。</div></div></div>'
        + fitProfileForm(profile, !profile || !profile.goalType);
      return;
    }

    const log = Object.assign(fitEmptyLog(), logs[fitEditDate] || {});
    const streak = fitStreak(logs);
    const latestWeight = fitLatestWeight(logs, profile);
    const todayDone = !!logs[today];
    const weightGap = (latestWeight && profile.targetWeight)
      ? (Math.round((Number(latestWeight) - Number(profile.targetWeight)) * 10) / 10)
      : '';

    root.innerHTML = ''
      + '<div class="fit-head"><div><div class="fit-title">' + fitEsc(person.name) + ' 的健身计划</div>'
      + '<div class="fit-sub">' + fitEsc(fitGoalLabel(profile.goalType))
      + (profile.goalNote ? ' · ' + fitEsc(profile.goalNote) : '')
      + ' · 每天把饮食、睡眠这些数据记下来。</div></div>'
      + '<button class="fit-btn fit-btn-secondary" type="button" onclick="fitOpenProfile()">编辑目标</button></div>'
      + '<div class="fit-stats">'
      + '<div class="fit-stat"><div class="fit-stat-value">' + streak + '</div><div class="fit-stat-label">连续打卡天数</div></div>'
      + '<div class="fit-stat"><div class="fit-stat-value">' + (todayDone ? '已完成' : '未打卡') + '</div><div class="fit-stat-label">今日状态</div></div>'
      + '<div class="fit-stat"><div class="fit-stat-value">' + (latestWeight || '—') + '</div><div class="fit-stat-label">最近体重 kg</div></div>'
      + '<div class="fit-stat"><div class="fit-stat-value">' + (weightGap === '' ? '—' : weightGap) + '</div><div class="fit-stat-label">距目标体重 kg</div></div>'
      + '</div>'
      + '<div class="fit-grid"><div>'
      + '<div class="fit-card"><h3>' + (fitEditDate === today ? '今日打卡' : fitEsc(fitEditDate) + ' 的记录') + '</h3>'
      + '<div class="fit-card-desc">饮食、睡眠、饮水、运动都可以记。保存后刷新页面也不会丢。</div>'
      + '<div class="fit-form">'
      + fitField('fitLogWeight', '体重 kg', log.weight, 'number', 'step="0.1" min="0"')
      + fitField('fitCalories', '今日总热量 kcal', log.calories, 'number', 'min="0"')
      + fitField('fitBreakfast', '早餐', log.breakfast, 'text', 'placeholder="吃了什么"')
      + fitField('fitLunch', '午餐', log.lunch, 'text', 'placeholder="吃了什么"')
      + fitField('fitDinner', '晚餐', log.dinner, 'text', 'placeholder="吃了什么"')
      + fitField('fitSnack', '加餐 / 零食', log.snack, 'text', 'placeholder="可选"')
      + fitField('fitWater', '饮水 ml', log.water, 'number', 'min="0"')
      + fitField('fitSleepHours', '睡眠小时', log.sleepHours, 'number', 'step="0.1" min="0"')
      + fitField('fitSleepQuality', '睡眠质量', log.sleepQuality, 'select-quality')
      + fitField('fitWorkoutMin', '运动分钟', log.workoutMin, 'number', 'min="0"')
      + fitField('fitWorkoutType', '运动内容', log.workoutType, 'text', 'full placeholder="例如：力量训练 / 跑步 / 散步"')
      + fitField('fitNotes', '今日备注', log.notes, 'textarea', 'placeholder="身体感觉、饮食偏差、明天要注意的事"')
      + '</div>'
      + '<div class="fit-actions"><button class="fit-btn fit-btn-primary" type="button" onclick="fitSaveLog()">保存这一天</button>'
      + (fitEditDate !== today ? '<button class="fit-btn fit-btn-secondary" type="button" onclick="fitPickDate(\'' + today + '\')">回到今天</button>' : '')
      + '</div>'
      + (fitSavedHint ? '<div class="fit-ok">' + fitEsc(fitSavedHint) + '</div>' : '')
      + '</div></div>'
      + '<div>'
      + '<div class="fit-card"><h3>当前目标</h3>'
      + '<div class="fit-goal-row"><span>目标类型</span><span>' + fitEsc(fitGoalLabel(profile.goalType)) + '</span></div>'
      + '<div class="fit-goal-row"><span>目标体重</span><span>' + (profile.targetWeight || '—') + ' kg</span></div>'
      + '<div class="fit-goal-row"><span>热量目标</span><span>' + (profile.calorieTarget || '—') + ' kcal</span></div>'
      + '<div class="fit-goal-row"><span>睡眠目标</span><span>' + (profile.sleepTarget || '—') + ' 小时</span></div>'
      + '<div class="fit-goal-row"><span>饮水目标</span><span>' + (profile.waterTarget || '—') + ' ml</span></div>'
      + '<div class="fit-goal-row"><span>运动目标</span><span>' + (profile.workoutTarget || '—') + ' 分钟</span></div>'
      + '</div>'
      + '<div class="fit-card"><h3>最近记录</h3><div class="fit-card-desc">点某一天可以回看或补记。</div>'
      + fitHistoryHtml(logs, fitEditDate)
      + '</div></div></div>';
  };

  fitMigrateLegacy();
})();
