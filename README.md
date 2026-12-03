# Preset Love ♥

Ứng dụng chỉnh màu ảnh chạy ngay trên điện thoại (PWA), làm quà tặng.
Ảnh được xử lý hoàn toàn trên máy, không tải lên server nào.

## Tính năng
- 31 preset có sẵn: **Phim** (Kodak Gold, Portra…), **Máy ảnh** (Leica, Fuji Classic Chrome/Velvia/Acros, Sony S-Cinetone, Canon, Hasselblad, Nikon, Ricoh GR, Contax T2…), **Aesthetic** (Pastel, Hoàng hôn…), **Đen trắng & điện ảnh** (Noir, Teal & Orange…)
  - Preset theo máy ảnh chỉ lấy cảm hứng từ "màu" đặc trưng của từng dòng máy, không phải bản sao chính xác.
- Chỉnh tay: ánh sáng, nhiệt độ màu, bão hòa, **HSL 8 dải màu**, tông màu vùng sáng/tối, tối viền, hạt phim
- Bộ chọn màu, chấm màu trực tiếp từ ảnh, bảng màu chủ đạo của ảnh
- Lưu preset riêng, xuất/nhập preset (file JSON), nhập LUT `.cube`
- Giữ nút ◐ để xem ảnh gốc, lưu ảnh JPEG ở độ phân giải gốc
- Giao diện Tiếng Việt / English
- Cài lên màn hình chính, dùng được khi không có mạng

## Chạy thử trên máy
```powershell
npm install
npm run dev
```

## Đưa lên GitHub Pages
1. Tạo repo trên GitHub, đẩy code lên nhánh `main`.
2. Vào **Settings → Pages → Source: GitHub Actions**.
3. Mỗi lần push, workflow `.github/workflows/deploy.yml` sẽ tự build và deploy.
4. Link có dạng `https://<tên-bạn>.github.io/<tên-repo>/` — gửi link này cho bạn bè.

## Cài như một app
- **iPhone**: mở link bằng **Safari** → nút Chia sẻ → **Thêm vào Màn hình chính**.
- **Android**: mở bằng Chrome → menu ⋮ → **Cài đặt ứng dụng** / **Thêm vào màn hình chính**.

## Cấu trúc
- `src/renderer.ts` — shader WebGL2 xử lý màu (toàn bộ phép chỉnh nằm ở đây)
- `src/presets.ts` — danh sách preset, thêm preset mới tại đây
- `src/params.ts` — các thông số chỉnh màu
- `src/main.ts` — giao diện và logic
- `public/sw.js`, `public/manifest.webmanifest` — phần PWA

## Kế hoạch tiếp theo
- Camera trực tiếp có bộ lọc (`getUserMedia` + cùng shader)
