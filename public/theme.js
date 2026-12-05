// Áp giao diện đã chọn ngay khi tải trang, tránh nháy nền đen
try {
  var bg = { cream: '#e3d9c2', blush: '#f1d9de', sage: '#d8e3d2', midnight: '#0a1224' };
  var th = localStorage.getItem('pl.theme');
  if (th && bg[th]) {
    document.documentElement.dataset.theme = th;
    document.querySelector('meta[name="theme-color"]').content = bg[th];
  }
} catch (e) { /* bỏ qua */ }
