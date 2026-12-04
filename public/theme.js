// Áp giao diện đã chọn ngay khi tải trang, tránh nháy nền đen
try {
  if (localStorage.getItem('pl.theme') === 'cream') {
    document.documentElement.dataset.theme = 'cream';
    document.querySelector('meta[name="theme-color"]').content = '#f3efe4';
  }
} catch (e) { /* bỏ qua */ }
