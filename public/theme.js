// Áp giao diện đã chọn ngay khi tải trang, tránh nháy nền đen
try {
  if (localStorage.getItem('pl.theme') === 'cream') {
    document.documentElement.dataset.theme = 'cream';
    document.querySelector('meta[name="theme-color"]').content = '#e3d9c2';
  }
} catch (e) { /* bỏ qua */ }
