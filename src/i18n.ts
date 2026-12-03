export type Lang = 'vi' | 'en';

// [tiếng Việt, English]
// Nguyên tắc: dùng từ người dùng bình thường hiểu được, tránh thuật ngữ nhiếp ảnh (HSL, tông, cường độ...).
const dict: Record<string, [string, string]> = {
  recent: ['Ảnh gần đây', 'Recent photos'],
  clearRecent: ['Xoá lịch sử ảnh', 'Clear recent photos'],
  clearedRecent: ['Đã xoá lịch sử ảnh', 'Recent photos cleared'],
  stamp: ['Dấu ngày giờ', 'Date stamp'],
  'stamp.0': ['Tắt', 'Off'],
  'stamp.1': ['Băng VHS', 'VHS tape'],
  'stamp.2': ['Ảnh phim', 'Film print'],
  saveDevice: ['Lưu vào máy', 'Save to device'],
  shareApps: ['Gửi Instagram, tin nhắn…', 'Send to Instagram, Messages…'],
  socialPreview: ['Xem trước trên Instagram', 'Preview on Instagram'],
  socialGrid: ['Trang cá nhân', 'Profile grid'],
  socialPost: ['Bài đăng', 'Feed post'],
  socialStory: ['Story', 'Story'],
  saveAll: ['Lưu tất cả', 'Save all'],
  gapLabel: ['Độ dày viền', 'Border width'],
  modePhoto: ['Ảnh', 'Photo'],
  modeVideo: ['Video', 'Video'],
  videoSaved: ['Đã quay xong', 'Video recorded'],
  videoFail: ['Máy này chưa hỗ trợ quay video trong app', 'This device cannot record video in the app'],
  fromPhoto: ['Lấy bộ lọc từ ảnh mẫu', 'Copy look from a photo'],
  fromPhotoName: ['Đặt tên cho bộ lọc vừa lấy (bỏ trống nếu chưa muốn lưu):', 'Name this look (leave empty to keep it unsaved):'],
  fromPhotoDone: ['Đã áp tông màu của ảnh mẫu', 'Applied the colour look of the photo'],
  collage: ['Ghép ảnh', 'Collage'],
  collageDone: ['Xong', 'Done'],
  collageEmpty: ['Hãy chọn ít nhất một ảnh', 'Choose at least one photo'],
  collageMax: ['Chỉ ghép được tối đa 9 ảnh', 'A collage holds up to 9 photos'],
  'gap.0': ['Không viền', 'No border'],
  'gap.1': ['Viền mỏng', 'Thin border'],
  'gap.2': ['Viền dày', 'Thick border'],
  'bg.0': ['Nền trắng', 'White'],
  'bg.1': ['Nền đen', 'Black'],
  'bg.2': ['Nền kem', 'Cream'],
  guideMenu: ['Hướng dẫn', 'How to use'],
  'guide.skip': ['Bỏ qua', 'Skip'],
  'guide.next': ['Tiếp', 'Next'],
  'guide.start': ['Bắt đầu', 'Get started'],
  'guide.welcome': ['Chào mừng đến Preset Love', 'Welcome to Preset Love'],
  'guide.welcomeBody': ['Chọn một tấm ảnh hoặc chụp trực tiếp, phủ bộ lọc màu kiểu phim, chỉnh theo ý rồi lưu lại. Ảnh chỉ nằm trên máy của bạn, không gửi đi đâu cả.', 'Pick a photo or shoot one, add a film-style colour look, adjust it and save. Photos stay on your device and are never uploaded.'],
  'guide.edit': ['Chỉnh ảnh', 'Editing a photo'],
  'guide.edit1': ['Tab Bộ lọc: chạm một bộ lọc để thử. Kéo thanh Mức áp dụng để đậm hoặc nhạt.', 'Filters tab: tap a look to try it. Drag Strength to make it stronger or softer.'],
  'guide.edit2': ['Tab Chỉnh: chọn một mục (Độ sáng, Ấm / Lạnh...) rồi kéo thanh bên dưới.', 'Adjust tab: pick an item (Brightness, Warm / Cool...) and drag the bar below.'],
  'guide.edit3': ['Bấm So sánh để xem ảnh gốc, rồi bấm Lưu khi ưng ý.', 'Tap Compare to see the original, then Save when you like it.'],
  'guide.cam': ['Chụp bằng camera', 'Using the camera'],
  'guide.cam1': ['Bấm dấu + ở góc trên, chọn Chụp ảnh. Lần đầu máy sẽ hỏi quyền camera, hãy chọn Cho phép.', 'Tap + at the top and choose Camera. The first time, allow camera access when asked.'],
  'guide.cam2': ['Vuốt dải bộ lọc ở dưới và chạm để chọn. Màu đổi ngay trên hình.', 'Swipe the filter strip and tap one. The colour changes live.'],
  'guide.cam3': ['Bấm nút tròn để chụp. Ảnh chuyển sang phần chỉnh, bấm Lưu để cất vào máy.', 'Tap the round button to shoot. The photo opens for editing, then tap Save.'],
  'guide.install': ['Cài lên máy như một app', 'Install it like an app'],
  'guide.ios1': ['Mở trang này bằng Safari (không dùng Chrome).', 'Open this page in Safari (not Chrome).'],
  'guide.ios2': ['Bấm nút Chia sẻ (hình vuông có mũi tên lên) ở thanh dưới.', 'Tap the Share button (square with an arrow) in the bottom bar.'],
  'guide.ios3': ['Kéo xuống, chọn Thêm vào Màn hình chính, rồi bấm Thêm.', 'Scroll down, choose Add to Home Screen, then tap Add.'],
  'guide.ios4': ['Mở app từ biểu tượng ngoài màn hình chính. Mở một lần khi có mạng, sau đó dùng được cả khi không có mạng.', 'Open the app from its home screen icon. Open it once online, then it works offline too.'],
  'guide.and1': ['Mở trang này bằng Chrome.', 'Open this page in Chrome.'],
  'guide.and2': ['Bấm menu ba chấm, chọn Cài đặt ứng dụng (hoặc Thêm vào màn hình chính).', 'Tap the three-dot menu, choose Install app (or Add to Home screen).'],
  'guide.and3': ['Mở app từ biểu tượng ngoài màn hình chính. Mở một lần khi có mạng, sau đó dùng được cả khi không có mạng.', 'Open the app from its home screen icon. Open it once online, then it works offline too.'],
  noRecent: ['Chưa có ảnh nào. Chọn hoặc chụp một tấm để bắt đầu.', 'Nothing yet. Choose or take a photo to start.'],
  add: ['Thêm ảnh', 'Add photo'],
  save: ['Lưu', 'Save'],
  chooseTitle: ['Chọn kiểu ảnh. Xem ngay.', 'Pick a look. See it live.'],
  chooseHint: ['Ảnh được xử lý ngay trên máy bạn, không tải lên đâu cả.', 'Photos are processed on your device and never uploaded.'],
  chooseBtn: ['Chọn ảnh', 'Choose photo'],
  compare: ['So sánh trước và sau', 'Compare before and after'],
  compareShort: ['So sánh', 'Compare'],
  before: ['Gốc', 'Original'],
  after: ['Đã chỉnh', 'Edited'],
  pick: ['Lấy màu từ ảnh', 'Pick a color from the photo'],
  pickShort: ['Lấy màu', 'Pick color'],
  pickOn: ['Chạm vào ảnh để lấy màu', 'Tap the photo to pick a color'],
  reset: ['Đặt lại', 'Reset'],
  resetDone: ['Đã đặt lại', 'Reset done'],

  // Camera
  camera: ['Chụp ảnh', 'Camera'],
  camShutter: ['Chụp', 'Take photo'],
  camFlip: ['Đổi camera trước/sau', 'Switch camera'],
  camGrid: ['Lưới 9 ô', 'Grid'],
  camRatio: ['Tỉ lệ khung', 'Aspect ratio'],
  camTimer: ['Hẹn giờ', 'Timer'],
  camClose: ['Đóng', 'Close'],
  camStarting: ['Đang mở camera…', 'Starting camera…'],
  camDenied: ['Chưa được phép dùng camera. Hãy cho phép camera cho trang này trong cài đặt rồi thử lại.', 'Camera access was blocked. Allow the camera for this page in settings, then try again.'],
  camUnsupported: ['Không mở được camera. Cần mở app bằng địa chỉ https (ví dụ link GitHub Pages).', 'Cannot open the camera. Open the app over https (for example the GitHub Pages link).'],
  camNone: ['Không tìm thấy camera trên thiết bị này.', 'No camera found on this device.'],

  'tab.presets': ['Bộ lọc', 'Filters'],
  'tab.adjust': ['Chỉnh', 'Adjust'],
  'tab.hsl': ['Từng màu', 'Each color'],
  'tab.tone': ['Phối màu', 'Tint'],
  fxTitle: ['Hiệu ứng thêm', 'Extra effects'],

  'cat.all': ['Tất cả', 'All'],
  'cat.film': ['Phim', 'Film'],
  'cat.camera': ['Máy ảnh', 'Cameras'],
  'cat.aesthetic': ['Dễ thương', 'Aesthetic'],
  'cat.bw': ['Đen trắng, điện ảnh', 'B&W, cinema'],
  'cat.mine': ['Của tôi', 'Mine'],
  intensity: ['Mức áp dụng', 'Strength'],
  none: ['Gốc', 'Original'],
  noMine: ['Chưa có bộ lọc riêng. Chỉnh ảnh rồi bấm "Lưu bộ lọc của tôi".', 'No custom filters yet. Edit a photo, then tap "Save as my filter".'],
  savePreset: ['Lưu bộ lọc của tôi', 'Save as my filter'],
  namePrompt: ['Đặt tên cho bộ lọc:', 'Name this filter:'],
  presetSaved: ['Đã lưu bộ lọc', 'Filter saved'],
  deletePreset: ['Xóa bộ lọc này?', 'Delete this filter?'],
  advanced: ['Nâng cao', 'Advanced'],
  importLut: ['Thêm bộ lọc từ file (.cube)', 'Add a filter file (.cube)'],
  lutLoaded: ['Đã thêm file lọc', 'Filter file added'],
  lutStrength: ['Mức áp dụng file lọc', 'Filter file strength'],
  lutRemove: ['Gỡ file lọc', 'Remove filter file'],
  lutBad: ['Không đọc được file này (chỉ hỗ trợ .cube 3D).', 'Cannot read this file (only 3D .cube is supported).'],
  exportPresets: ['Xuất bộ lọc của tôi', 'Export my filters'],
  importPresets: ['Nhập bộ lọc', 'Import filters'],
  importedPresets: ['Đã nhập bộ lọc', 'Filters imported'],
  importBad: ['File không hợp lệ', 'Invalid file'],

  // Tên thanh chỉnh và lời giải thích ngắn bên dưới
  'p.exposure': ['Độ sáng', 'Brightness'],
  'hint.exposure': ['Làm cả bức ảnh sáng hơn (kéo phải) hoặc tối hơn (kéo trái).', 'Make the whole photo brighter (right) or darker (left).'],
  'p.contrast': ['Tương phản', 'Contrast'],
  'hint.contrast': ['Chỗ sáng sáng hơn, chỗ tối tối hơn. Ảnh trông rõ nét, đậm hơn.', 'Brights get brighter, darks get darker. The photo looks punchier.'],
  'p.highlights': ['Phần sáng', 'Bright areas'],
  'hint.highlights': ['Chỉ chỉnh những chỗ đang rất sáng, như bầu trời hay ánh đèn.', 'Only affects very bright parts, like the sky or lights.'],
  'p.shadows': ['Phần tối', 'Dark areas'],
  'hint.shadows': ['Chỉ chỉnh những chỗ đang tối. Kéo phải để thấy rõ chi tiết trong bóng.', 'Only affects dark parts. Drag right to reveal detail in shadows.'],
  'p.fade': ['Phai màu', 'Faded look'],
  'hint.fade': ['Làm màu nhạt đi nhẹ nhàng, giống ảnh phim cũ.', 'Softens the colors, like an old film photo.'],
  'p.temperature': ['Ấm / Lạnh', 'Warm / Cool'],
  'hint.temperature': ['Kéo phải ảnh ngả vàng ấm, kéo trái ảnh ngả xanh lạnh.', 'Right makes it warm and yellow, left makes it cool and blue.'],
  'p.tint': ['Xanh lá / Hồng', 'Green / Pink'],
  'hint.tint': ['Kéo phải ảnh ngả hồng, kéo trái ảnh ngả xanh lá.', 'Right adds pink, left adds green.'],
  'p.saturation': ['Độ đậm màu', 'Color strength'],
  'hint.saturation': ['Màu đậm rực hơn (kéo phải) hoặc nhạt đi (kéo trái).', 'Colors get richer (right) or paler (left).'],
  'p.vibrance': ['Màu tươi', 'Vivid colors'],
  'hint.vibrance': ['Làm tươi những màu đang nhạt mà không làm màu da bị quá đậm.', 'Brightens dull colors without overdoing skin tones.'],
  'p.mono': ['Đen trắng', 'Black & white'],
  'hint.mono': ['Kéo phải để bỏ dần màu, hết cỡ là ảnh đen trắng.', 'Drag right to remove color, all the way for black and white.'],
  'p.vignette': ['Tối góc ảnh', 'Dark corners'],
  'hint.vignette': ['Làm bốn góc tối đi để mắt nhìn vào giữa ảnh. Kéo trái để làm góc sáng.', 'Darkens the corners to draw the eye in. Drag left for light corners.'],
  'p.grain': ['Hạt phim', 'Film grain'],
  'hint.grain': ['Thêm những hạt li ti như ảnh chụp bằng phim.', 'Adds tiny specks like a film photo.'],
  'p.balance': ['Nghiêng về sáng / tối', 'Light / dark balance'],
  'p.shadowAmt': ['Mức màu ở phần tối', 'Dark areas amount'],
  'p.highlightAmt': ['Mức màu ở phần sáng', 'Bright areas amount'],
  shadowColor: ['Màu cho phần tối', 'Color for dark areas'],
  highlightColor: ['Màu cho phần sáng', 'Color for bright areas'],
  toneHint: ['Nhuộm thêm một màu vào phần tối và phần sáng của ảnh để tạo không khí riêng.', 'Add a color to the dark and bright parts of the photo to set a mood.'],
  hslHint: ['Chọn một màu rồi chỉnh riêng màu đó, ví dụ làm trời xanh hơn hoặc da ấm hơn.', 'Pick a color and adjust only that one, like a bluer sky or warmer skin.'],
  hue: ['Đổi sang màu khác', 'Shift color'],
  sat: ['Độ đậm', 'Strength'],
  lum: ['Độ sáng', 'Brightness'],
  'band.0': ['Đỏ', 'Red'],
  'band.1': ['Cam', 'Orange'],
  'band.2': ['Vàng', 'Yellow'],
  'band.3': ['Xanh lá', 'Green'],
  'band.4': ['Xanh ngọc', 'Aqua'],
  'band.5': ['Xanh dương', 'Blue'],
  'band.6': ['Tím', 'Purple'],
  'band.7': ['Hồng', 'Pink'],
  tapReset: ['Chạm vào số để đặt lại', 'Tap the number to reset'],

  paletteTitle: ['Màu nổi bật trong ảnh', 'Main colors in the photo'],
  pickedTitle: ['Màu đang chọn', 'Selected color'],
  copy: ['Sao chép', 'Copy'],
  copied: ['Đã sao chép', 'Copied'],
  toShadow: ['Dùng cho phần tối', 'Use for dark areas'],
  toHighlight: ['Dùng cho phần sáng', 'Use for bright areas'],
  paletteHint: ['Dùng nút "Lấy màu" dưới ảnh để lấy màu bất kỳ, hoặc tự chọn màu bên dưới.', 'Use the "Pick color" button under the photo, or choose a color below.'],
  chooseColor: ['Chọn màu', 'Choose color'],

  saved: ['Đã mở bảng lưu ảnh', 'Share sheet opened'],
  downloaded: ['Đã tải ảnh về máy', 'Image downloaded'],
  saveFail: ['Không lưu được ảnh', 'Could not save the image'],
  loadFail: ['Không mở được ảnh này', 'Could not open this image'],
  noWebgl: ['Trình duyệt này không hỗ trợ WebGL2. Hãy thử Safari/Chrome mới hơn.', 'This browser does not support WebGL2. Try a newer Safari/Chrome.'],
};

let lang: Lang = 'vi';
try {
  const s = localStorage.getItem('pl.lang');
  if (s === 'vi' || s === 'en') lang = s;
} catch {
  /* bỏ qua nếu bị chặn localStorage */
}

export function getLang(): Lang {
  return lang;
}

export function setLang(l: Lang): void {
  lang = l;
  try {
    localStorage.setItem('pl.lang', l);
  } catch {
    /* ignore */
  }
  document.documentElement.lang = l;
}

export function t(key: string): string {
  const e = dict[key];
  return e ? e[lang === 'vi' ? 0 : 1] : key;
}
