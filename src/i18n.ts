export type Lang = 'vi' | 'en';

// [tiếng Việt, English]
const dict: Record<string, [string, string]> = {
  open: ['Mở ảnh', 'Open'],
  save: ['Lưu', 'Save'],
  sample: ['Dùng ảnh mẫu', 'Try a sample'],
  chooseTitle: ['Chọn một tấm ảnh để bắt đầu', 'Choose a photo to start'],
  chooseHint: ['Ảnh được xử lý ngay trên máy bạn, không tải lên đâu cả.', 'Photos are processed on your device and never uploaded.'],
  chooseBtn: ['Chọn ảnh', 'Choose photo'],
  compare: ['So sánh trước và sau', 'Compare before and after'],
  compareShort: ['So sánh', 'Compare'],
  before: ['Gốc', 'Original'],
  after: ['Đã chỉnh', 'Edited'],
  pick: ['Chấm màu từ ảnh', 'Pick a color from the photo'],
  pickShort: ['Chấm màu', 'Pick'],
  pickOn: ['Chạm vào ảnh để lấy màu', 'Tap the photo to pick a color'],
  reset: ['Đặt lại', 'Reset'],
  resetDone: ['Đã đặt lại', 'Reset done'],

  'tab.presets': ['Preset', 'Presets'],
  'tab.light': ['Sáng', 'Light'],
  'tab.color': ['Màu', 'Color'],
  'tab.hsl': ['HSL', 'HSL'],
  'tab.tone': ['Tông', 'Tone'],
  fxTitle: ['Viền và hạt phim', 'Vignette and grain'],
  'tab.palette': ['Bảng màu', 'Palette'],

  'cat.all': ['Tất cả', 'All'],
  'cat.film': ['Phim', 'Film'],
  'cat.camera': ['Máy ảnh', 'Cameras'],
  'cat.aesthetic': ['Aesthetic', 'Aesthetic'],
  'cat.bw': ['Đen trắng & điện ảnh', 'B&W & cinema'],
  'cat.mine': ['Của tôi', 'Mine'],
  intensity: ['Cường độ preset', 'Preset strength'],
  none: ['Gốc', 'Original'],
  noMine: ['Chưa có preset riêng. Chỉnh ảnh rồi bấm "Lưu preset".', 'No custom presets yet. Edit a photo, then tap "Save preset".'],
  savePreset: ['Lưu preset', 'Save preset'],
  namePrompt: ['Đặt tên cho preset:', 'Name this preset:'],
  presetSaved: ['Đã lưu preset', 'Preset saved'],
  deletePreset: ['Xóa preset này?', 'Delete this preset?'],
  importLut: ['Nhập LUT (.cube)', 'Import LUT (.cube)'],
  lutLoaded: ['Đã nạp LUT', 'LUT loaded'],
  lutStrength: ['Cường độ LUT', 'LUT strength'],
  lutRemove: ['Gỡ LUT', 'Remove LUT'],
  lutBad: ['Không đọc được file LUT (chỉ hỗ trợ .cube 3D).', 'Cannot read this LUT (only 3D .cube is supported).'],
  exportPresets: ['Xuất preset của tôi', 'Export my presets'],
  importPresets: ['Nhập preset', 'Import presets'],
  importedPresets: ['Đã nhập preset', 'Presets imported'],
  importBad: ['File preset không hợp lệ', 'Invalid preset file'],

  'p.exposure': ['Độ phơi sáng', 'Exposure'],
  'p.contrast': ['Tương phản', 'Contrast'],
  'p.highlights': ['Vùng sáng', 'Highlights'],
  'p.shadows': ['Vùng tối', 'Shadows'],
  'p.fade': ['Phai màu', 'Fade'],
  'p.temperature': ['Nhiệt độ màu', 'Temperature'],
  'p.tint': ['Sắc thái (xanh ↔ hồng)', 'Tint (green ↔ magenta)'],
  'p.saturation': ['Bão hòa', 'Saturation'],
  'p.vibrance': ['Sống động', 'Vibrance'],
  'p.mono': ['Đen trắng', 'Black & white'],
  'p.vignette': ['Tối viền', 'Vignette'],
  'p.grain': ['Hạt phim', 'Grain'],
  'p.balance': ['Cân bằng sáng/tối', 'Balance'],
  'p.shadowAmt': ['Mức độ màu vùng tối', 'Shadow tint amount'],
  'p.highlightAmt': ['Mức độ màu vùng sáng', 'Highlight tint amount'],
  shadowColor: ['Màu vùng tối', 'Shadow color'],
  highlightColor: ['Màu vùng sáng', 'Highlight color'],
  hue: ['Sắc độ', 'Hue'],
  sat: ['Bão hòa', 'Saturation'],
  lum: ['Độ sáng', 'Luminance'],
  'band.0': ['Đỏ', 'Red'],
  'band.1': ['Cam', 'Orange'],
  'band.2': ['Vàng', 'Yellow'],
  'band.3': ['Lục', 'Green'],
  'band.4': ['Lam nhạt', 'Aqua'],
  'band.5': ['Lam', 'Blue'],
  'band.6': ['Tím', 'Purple'],
  'band.7': ['Hồng', 'Magenta'],
  tapReset: ['Chạm vào số để đặt lại', 'Tap the number to reset'],

  paletteTitle: ['Màu chủ đạo của ảnh', 'Dominant colors'],
  pickedTitle: ['Màu đang chọn', 'Selected color'],
  copy: ['Sao chép', 'Copy'],
  copied: ['Đã sao chép', 'Copied'],
  toShadow: ['Dùng cho vùng tối', 'Use for shadows'],
  toHighlight: ['Dùng cho vùng sáng', 'Use for highlights'],
  paletteHint: ['Dùng nút "Chấm màu" trên ảnh để lấy màu bất kỳ, hoặc tự chọn màu bên dưới.', 'Use the "Pick color" button on the photo, or choose a color below.'],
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
