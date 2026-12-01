// 宣告全域變數儲存 Three.js 場景管理器
let world;
// 設定初始視角大小（數值越小畫面越放大，數值越大畫面越縮小）
let viewSize = 28;
// 目標視角大小，用於實現滑順的滾輪縮放過渡效果
let targetViewSize = 28;

// p5.js 初始化函式，程式啟動時執行一次
function setup() {
  // 建立一個全螢幕的 2D 畫布（實際 3D 畫面由 Three.js 的 WebGLRenderer 渲染）
  let cnv = createCanvas(windowWidth, windowHeight);
  // 將 p5 畫布隱藏，避免遮擋 Three.js 的 3D 渲染畫面
  cnv.style('display', 'none');

  // 實例化 scene.js 中定義的 3D 場景類別
  world = new LowPolyScene(windowWidth, windowHeight);
  // 套用初始的攝影機縮放距離
  world.updateCameraZoom(viewSize);
}

// p5.js 主繪圖迴圈，每秒約執行 60 次
function draw() {
  // 使用線性插值讓目前的 viewSize 平滑趨近於 targetViewSize
  viewSize = lerp(viewSize, targetViewSize, 0.1);
  // 更新 3D 攝影機的位置與縮放距離
  world.updateCameraZoom(viewSize);

  // 計算距離上一幀經過的時間（秒），確保移動速度不受幀率影響
  let dt = deltaTime / 1000;
  // 更新場景中行人與腳踏車的移動狀態
  world.update(dt);
  // 渲染 3D 場景畫面
  world.render();
}

// p5.js 滑鼠滾輪事件監聽函式
function mouseWheel(event) {
  // 根據滾輪滾動方向（event.delta）調整目標視角大小
  targetViewSize += event.delta * 0.02;
  // 限制 viewSize 的最小與最大值，避免過度放大穿模或縮得太小
  targetViewSize = constrain(targetViewSize, 12, 65);
  // 回傳 false 防止瀏覽器頁面跟著上下捲動
  return false;
}

// p5.js 視窗大小改變事件監聽函式
function windowResized() {
  // 同步調整 p5 畫布尺寸
  resizeCanvas(windowWidth, windowHeight);
  // 通知 Three.js 場景更新渲染器尺寸與攝影機長寬比
  world.onResize(windowWidth, windowHeight);
}
