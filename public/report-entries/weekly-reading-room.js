// Register the reading room without replacing saved titles, groups or folders.
(() => {
  const entry = {
    "id": "weekly-reading-room",
    "groupId": "ai-platform",
    "title": "周报阅读室",
    "url": "https://clairku.github.io/clair-ai-studio/reports/weekly-reading-room/",
    "pinned": false,
    "position": -70,
    "createdAt": "2026-12-25",
    "modifiedAt": "2026-12-25",
    "source": "本周周报与往期时间线，登录本人账号阅读原件。",
    "access": "production",
    "workType": "reporting",
    "tags": [
      "周报",
      "时间线",
      "私有报告"
    ],
    "preview": "weekly-reading-room.svg"
  };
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
  } catch {
    // The top-level document link remains available if browser storage is disabled.
  }
})();
