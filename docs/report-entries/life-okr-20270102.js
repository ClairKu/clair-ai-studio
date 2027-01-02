(() => {
  const entry = {"id":"life-okr-20270102","groupId":"ai-workbench","title":"2027 人生 OKR｜有能力去遠方，有想回去的地方","url":"https://clairku.github.io/clair-ai-studio/reports/life-okr-20270102/","preview":"life-okr-20270102.svg","pinned":false,"position":-85,"createdAt":"2027-01-02","modifiedAt":"2027-01-02","source":"六個人生目標與四季路線。比較兩地的自由月數，記錄目標證據及取捨。","access":"production","workType":"reporting","tags":["个人","人生 OKR","人生規劃","2027","HTML"]};
  const key = "clair-service-report-workbench-v1";
  const marker = "clair-studio-entry-" + entry.id;
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '{"groups":[],"reports":[]}');
    if (!Array.isArray(saved.groups) || !Array.isArray(saved.reports)) return;
    const old = saved.reports.find(item => item.id === entry.id || item.url === entry.url);
    if (old) {
      if (old.title === "今日人生 OKR｜2027 年第一个周六") old.title = entry.title;
      if (old.source === "过一个下周还想再来一次的周六。可切换 60 分钟和 10 分钟计划，记录一个瞬间，给下周留半小时。") old.source = entry.source;
      if (JSON.stringify(old.tags) === "[\"个人\",\"人生 OKR\",\"周末\",\"2027\",\"HTML\"]") old.tags = entry.tags;
      if (old.preview === entry.preview) old.preview = entry.preview + "?v=annual";
    } else if (!localStorage.getItem(marker)) {
      saved.reports.push(entry);
    } else return;
    const next = JSON.stringify(saved);
    if (localStorage.getItem(key) !== next) localStorage.setItem(key, next);
    localStorage.setItem(marker, "1");
  } catch {}
})();
