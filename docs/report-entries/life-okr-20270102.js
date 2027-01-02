(() => {
  const entry = {"id":"life-okr-20270102","groupId":"ai-workbench","title":"今日人生 OKR｜2027 年第一个周六","url":"https://clairku.github.io/clair-ai-studio/reports/life-okr-20270102/","preview":"life-okr-20270102.svg","pinned":false,"position":-85,"createdAt":"2027-01-02","modifiedAt":"2027-01-02","source":"过一个下周还想再来一次的周六。可切换 60 分钟和 10 分钟计划，记录一个瞬间，给下周留半小时。","access":"production","workType":"reporting","tags":["个人","人生 OKR","周末","2027","HTML"]};
  const key = "clair-service-report-workbench-v1";
  const marker = "clair-studio-entry-" + entry.id;
  try {
    if (localStorage.getItem(marker)) return;
    const saved = JSON.parse(localStorage.getItem(key) || '{"groups":[],"reports":[]}');
    if (!Array.isArray(saved.groups) || !Array.isArray(saved.reports)) return;
    if (!saved.reports.some(item => item.id === entry.id || item.url === entry.url)) {
      saved.reports.push(entry);
      localStorage.setItem(key, JSON.stringify(saved));
    }
    localStorage.setItem(marker, "1");
  } catch {}
})();
