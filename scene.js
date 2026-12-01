// 定義 3D 場景管理類別
class LowPolyScene {
  // 建構子，接收視窗寬度與高度
  constructor(width, height) {
    // 建立 Three.js 場景物件
    this.scene = new THREE.Scene();
    // 設定淡藍色的背景與距離霧氣，營造清新空氣感
    this.scene.background = new THREE.Color(0xcbe7f5);
    this.scene.fog = new THREE.FogExp2(0xcbe7f5, 0.008);

    // 建立透視攝影機（視角 45 度、長寬比、近裁面、遠裁面）
    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 500);
    // 設定攝影機朝向的中心點為世界原點
    this.cameraTarget = new THREE.Vector3(0, 0, 0);

    // 建立 WebGL 渲染器並開啟抗鋸齒
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    // 設定渲染器輸出尺寸
    this.renderer.setSize(width, height);
    // 設定像素比以支援高解析度螢幕
    this.renderer.setPixelRatio(window.devicePixelRatio);
    // 啟用陰影貼圖功能
    this.renderer.shadowMap.enabled = true;
    // 設定為柔和陰影類型（PCFSoftShadowMap）
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // 將渲染器的 canvas 元素加入網頁 body 中
    document.body.appendChild(this.renderer.domElement);

    // 儲存所有會移動的角色（行人與單車騎士）陣列
    this.agents = [];

    // 依序初始化燈光、水面、平台與橋樑、裝飾物件、移動角色
    this.initLights();
    this.initWater();
    this.initPlatformsAndBridges();
    this.initProps();
    this.initAgents();
  }

  // 根據傳入的 viewSize 更新透視攝影機位置（保持右上方斜俯視角度）
  updateCameraZoom(viewSize) {
    // 定義右上方斜俯視的方向向量（X為右、Y為上、Z為前）
    const dir = new THREE.Vector3(1, 0.85, 1).normalize();
    // 依據 viewSize 計算攝影機距離原點的實際長度
    const distance = viewSize * 1.4;
    // 設定攝影機在三維空間中的位置
    this.camera.position.copy(dir).multiplyScalar(distance);
    // 讓攝影機始終注視場景中心點
    this.camera.lookAt(this.cameraTarget);
  }

  // 初始化場景光源與柔和陰影
  initLights() {
    // 建立半球光，模擬天空淡藍光與水面反光，提供基礎環境亮度
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x89c4e1, 0.65);
    hemiLight.position.set(0, 50, 0);
    this.scene.add(hemiLight);

    // 建立平行光作為主光源（太陽光），產生柔和陰影
    const dirLight = new THREE.DirectionalLight(0xfff5e4, 0.9);
    // 設定光源從左上方照射，讓陰影自然投射在平台表面
    dirLight.position.set(25, 45, 20);
    // 開啟此光源的投射陰影功能
    dirLight.castShadow = true;

    // 設定陰影貼圖解析度，數值越高陰影邊緣越細膩
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    // 設定陰影攝影機的涵蓋範圍，確保三個平台都在陰影計算區內
    const d = 35;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.camera.near = 1;
    dirLight.shadow.camera.far = 120;
    // 微調陰影偏移量，防止表面出現條紋狀陰影失真（Shadow Acne）
    dirLight.shadow.bias = -0.0005;

    this.scene.add(dirLight);
  }

  // 建立淡藍色水面
  initWater() {
    // 建立大片平面幾何體作為水面
    const waterGeo = new THREE.PlaneGeometry(300, 300);
    // 建立帶有微光澤的淡藍色標準材質
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x8bd3f7,
      roughness: 0.25,
      metalness: 0.1
    });
    // 組合幾何體與材質建立網格
    const water = new THREE.Mesh(waterGeo, waterMat);
    // 將平面繞 X 軸旋轉 -90 度使其水平放置
    water.rotation.x = -Math.PI / 2;
    // 將水面高度設為 Y = 0
    water.position.y = 0;
    // 讓水面可以接收平台與橋樑的陰影
    water.receiveShadow = true;
    this.scene.add(water);
  }

  // 動態繪製黃黑斜條紋 Canvas 貼圖
  createHazardStripeTexture() {
    // 建立一個 2D Canvas 畫布
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');

    // 填滿亮黃色底色
    ctx.fillStyle = '#f5c518';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 設定黑色畫筆繪製斜線條紋
    ctx.fillStyle = '#222222';
    // 迴圈繪製等距的平行四邊形黑條紋
    for (let x = -64; x < canvas.width + 64; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 16, 0);
      ctx.lineTo(x - 16, canvas.height);
      ctx.lineTo(x - 32, canvas.height);
      ctx.closePath();
      ctx.fill();
    }

    // 將 Canvas 轉換為 Three.js 貼圖物件
    const texture = new THREE.CanvasTexture(canvas);
    // 設定水平與垂直方向皆為重複平鋪模式
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    // 設定水平方向重複 4 次，讓條紋比例更緊湊
    texture.repeat.set(4, 1);
    return texture;
  }

  // 建立 3 塊方形平台與連接的黃色欄杆橋樑
  initPlatformsAndBridges() {
    // 取得黃黑斜條紋貼圖
    const stripeTex = this.createHazardStripeTexture();
    // 建立側面專用的黃黑斜條紋材質
    const sideMat = new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.6 });
    // 建立平台頂部灰白色水泥地面材質
    const topMat = new THREE.MeshStandardMaterial({ color: 0xe6e9ef, roughness: 0.8 });
    // 建立平台底部深色材質
    const bottomMat = new THREE.MeshStandardMaterial({ color: 0x555555 });

    // 依照 BoxGeometry 的六個面順序配置材質：[右, 左, 上, 下, 前, 後]
    const platformMaterials = [sideMat, sideMat, topMat, bottomMat, sideMat, sideMat];

    // 定義 3 塊平台的中心座標與尺寸（頂部表面高度皆為 Y = 1.2）
    const platforms = [
      { x: -10, z: -8, w: 12, d: 12 }, // 平台 1（左後方）
      { x: 10, z: -8, w: 12, d: 12 },  // 平台 2（右後方）
      { x: 0, z: 10, w: 14, d: 11 }    // 平台 3（前下方）
    ];

    // 迴圈建立這 3 塊平台
    platforms.forEach(p => {
      // 建立平台方塊幾何體（厚度為 1.2）
      const geo = new THREE.BoxGeometry(p.w, 1.2, p.d);
      const mesh = new THREE.Mesh(geo, platformMaterials);
      // 設定位置，讓平台底部略微浸入水面下，頂面位於 Y = 1.2
      mesh.position.set(p.x, 0.6, p.z);
      // 開啟投射與接收陰影
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    });

    // 建立連接平台 1 與平台 2 的水平橋樑（沿 X 軸方向）
    this.createBridge(new THREE.Vector3(-4, 1.2, -8), new THREE.Vector3(4, 1.2, -8), 2.6);
    // 建立連接平台 2 與平台 3 的斜向橋樑
    this.createBridge(new THREE.Vector3(8, 1.2, -2), new THREE.Vector3(3, 1.2, 4.5), 2.6);
    // 建立連接平台 3 與平台 1 的斜向橋樑
    this.createBridge(new THREE.Vector3(-3, 1.2, 4.5), new THREE.Vector3(-8, 1.2, -2), 2.6);
  }

  // 建立連接兩點之間的橋樑與兩側黃色欄杆
  createBridge(startVec, endVec, width) {
    // 建立橋樑群組方便統一旋轉與定位
    const bridgeGroup = new THREE.Group();
    // 計算兩端點之間的距離作為橋長
    const length = startVec.distanceTo(endVec);
    // 計算兩端點的中點座標
    const midPoint = new THREE.Vector3().addVectors(startVec, endVec).multiplyScalar(0.5);

    // 建立橋面木板/石板方塊
    const deckGeo = new THREE.BoxGeometry(width, 0.25, length);
    const deckMat = new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.7 });
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.position.y = -0.05;
    deck.castShadow = true;
    deck.receiveShadow = true;
    bridgeGroup.add(deck);

    // 建立黃色欄杆材質
    const railMat = new THREE.MeshStandardMaterial({ color: 0xffd100, roughness: 0.4 });
    // 計算橋樑兩側欄杆的 X 軸偏移位置
    const sideOffsets = [-width / 2 + 0.12, width / 2 - 0.12];

    // 為左右兩側分別建立橫桿與立柱
    sideOffsets.forEach(offsetX => {
      // 建立上方水平扶手橫桿
      const topRailGeo = new THREE.BoxGeometry(0.12, 0.12, length);
      const topRail = new THREE.Mesh(topRailGeo, railMat);
      topRail.position.set(offsetX, 0.85, 0);
      topRail.castShadow = true;
      bridgeGroup.add(topRail);

      // 建立中間水平橫桿
      const midRail = new THREE.Mesh(topRailGeo, railMat);
      midRail.position.set(offsetX, 0.45, 0);
      midRail.castShadow = true;
      bridgeGroup.add(midRail);

      // 沿著橋長每隔一段距離建立垂直欄杆立柱
      const postCount = Math.max(3, Math.floor(length / 1.5));
      const postGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.9, 6);
      for (let i = 0; i <= postCount; i++) {
        // 計算每根立柱在橋長上的 Z 軸位置
        const zPos = -length / 2 + (length / postCount) * i;
        const post = new THREE.Mesh(postGeo, railMat);
        post.position.set(offsetX, 0.45, zPos);
        post.castShadow = true;
        bridgeGroup.add(post);
      }
    });

    // 將橋樑群組移動至中點位置
    bridgeGroup.position.copy(midPoint);
    // 讓橋樑的 Z 軸朝向終點方向自動旋轉對齊
    bridgeGroup.lookAt(endVec);
    this.scene.add(bridgeGroup);
  }

  // 在平台上配置低多邊形的樹、長椅與路燈
  initProps() {
    // 平台頂部高度常數
    const groundY = 1.2;

    // 定義樹木位置與顏色設定（isPurple 為 true 時使用紫色系多面體球）
    const trees = [
      { x: -13.5, z: -11.5, isPurple: false, scale: 1.1 },
      { x: -14.0, z: -5.0,  isPurple: true,  scale: 0.9 },
      { x: -7.5,  z: -12.0, isPurple: false, scale: 1.0 },
      { x: 13.5,  z: -11.5, isPurple: true,  scale: 1.15 },
      { x: 14.0,  z: -5.5,  isPurple: false, scale: 0.95 },
      { x: 8.0,   z: -12.0, isPurple: false, scale: 1.05 },
      { x: -4.5,  z: 13.5,  isPurple: false, scale: 1.1 },
      { x: 4.5,   z: 13.5,  isPurple: true,  scale: 1.0 },
      { x: 0.0,   z: 14.0,  isPurple: false, scale: 0.85 }
    ];

    // 迴圈建立所有樹木
    trees.forEach(t => {
      const tree = this.createLowPolyTree(t.isPurple);
      tree.position.set(t.x, groundY, t.z);
      tree.scale.setScalar(t.scale);
      this.scene.add(tree);
    });

    // 定義長椅位置與旋轉角度（弧度）
    const benches = [
      { x: -10, z: -11.5, rotY: 0 },
      { x: 10,  z: -11.5, rotY: 0 },
      { x: 0,   z: 12.2,  rotY: Math.PI },
      { x: -4.8, z: 9.5,  rotY: Math.PI / 2 }
    ];

    // 迴圈建立所有長椅
    benches.forEach(b => {
      const bench = this.createBench();
      bench.position.set(b.x, groundY, b.z);
      bench.rotation.y = b.rotY;
      this.scene.add(bench);
    });

    // 定義路燈位置
    const lamps = [
      { x: -5.5, z: -9.8 },
      { x: 5.5,  z: -9.8 },
      { x: 9.5,  z: -3.2 },
      { x: -9.5, z: -3.2 },
      { x: 4.2,  z: 5.8 },
      { x: -4.2, z: 5.8 }
    ];

    // 迴圈建立所有路燈
    lamps.forEach(l => {
      const lamp = this.createStreetLamp();
      lamp.position.set(l.x, groundY, l.z);
      this.scene.add(lamp);
    });
  }

  // 建立低多邊形樹（圓柱樹幹 + 三顆大小不同的綠色或紫色多面體球）
  createLowPolyTree(isPurple) {
    const treeGroup = new THREE.Group();

    // 建立棕色圓柱樹幹（6 邊形低多邊形質感）
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.35, 1.8, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5338, flatShading: true });
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 0.9;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    treeGroup.add(trunk);

    // 根據參數決定樹葉為紫色系或綠色系
    const colors = isPurple
      ? [0x9b5de5, 0x7b2cbf, 0xb5179e] // 三種層次的紫色
      : [0x52b788, 0x40916c, 0x74c69d]; // 三種層次的綠色

    // 定義三顆大小與位置不同的正二十面體球（IcosahedronGeometry）參數
    const leavesConfig = [
      { r: 1.05, x: 0,    y: 2.3, z: 0,    color: colors[0] }, // 中央主樹冠（最大）
      { r: 0.78, x: 0.55, y: 1.95, z: 0.35, color: colors[1] }, // 右側次樹冠（中等）
      { r: 0.62, x: -0.5, y: 2.1, z: -0.3, color: colors[2] }  // 左側小樹冠（最小）
    ];

    // 迴圈建立三顆多面體球樹冠
    leavesConfig.forEach(cfg => {
      // 使用 detail = 0 的正二十面體呈現明顯的低多邊形切面
      const leafGeo = new THREE.IcosahedronGeometry(cfg.r, 0);
      const leafMat = new THREE.MeshStandardMaterial({
        color: cfg.color,
        flatShading: true, // 啟用平面著色強化低多邊形稜角
        roughness: 0.8
      });
      const leafMesh = new THREE.Mesh(leafGeo, leafMat);
      leafMesh.position.set(cfg.x, cfg.y, cfg.z);
      // 隨機微調旋轉角度讓每棵樹看起來更自然
      leafMesh.rotation.set(Math.random(), Math.random(), Math.random());
      leafMesh.castShadow = true;
      leafMesh.receiveShadow = true;
      treeGroup.add(leafMesh);
    });

    return treeGroup;
  }

  // 使用方塊與圓柱拼出低多邊形公園長椅
  createBench() {
    const benchGroup = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xd98a3c, roughness: 0.7 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x333842, roughness: 0.5 });

    // 建立椅面木板（方塊）
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 0.65), woodMat);
    seat.position.set(0, 0.45, 0);
    seat.castShadow = true;
    seat.receiveShadow = true;
    benchGroup.add(seat);

    // 建立椅背木板（方塊，略微向後傾斜）
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.45, 0.1), woodMat);
    back.position.set(0, 0.78, -0.28);
    back.rotation.x = -0.15;
    back.castShadow = true;
    back.receiveShadow = true;
    benchGroup.add(back);

    // 建立左右兩側椅腳與支撐架（方塊）
    const legGeo = new THREE.BoxGeometry(0.12, 0.45, 0.6);
    [-0.8, 0.8].forEach(xPos => {
      const leg = new THREE.Mesh(legGeo, metalMat);
      leg.position.set(xPos, 0.225, 0);
      leg.castShadow = true;
      benchGroup.add(leg);
    });

    return benchGroup;
  }

  // 使用圓柱、方塊與球拼出低多邊形路燈
  createStreetLamp() {
    const lampGroup = new THREE.Group();
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x2b2d42, roughness: 0.4 });
    // 發光燈泡材質（帶自發光效果）
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff3b0,
      emissive: 0xffd166,
      emissiveIntensity: 0.8
    });

    // 建立底座（圓柱）
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.25, 8), poleMat);
    base.position.y = 0.125;
    base.castShadow = true;
    lampGroup.add(base);

    // 建立細長燈柱（圓柱）
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 3.2, 8), poleMat);
    pole.position.y = 1.6;
    pole.castShadow = true;
    lampGroup.add(pole);

    // 建立頂部燈罩頂蓋（扁平圓柱）
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.35, 0.15, 6), poleMat);
    cap.position.y = 3.45;
    cap.castShadow = true;
    lampGroup.add(cap);

    // 建立發光燈球（低多邊形球體）
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), bulbMat);
    bulb.position.y = 3.25;
    lampGroup.add(bulb);

    return lampGroup;
  }

  // 建立低多邊形行人模型（包含可擺動的雙腳）
  createPedestrianMesh(shirtColor) {
    const group = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xffcdb2 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2b2d42 });

    // 頭部（低多邊形球體）
    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), skinMat);
    head.position.y = 1.45;
    head.castShadow = true;
    group.add(head);

    // 身體軀幹（方塊）
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.24), shirtMat);
    body.position.y = 0.98;
    body.castShadow = true;
    group.add(body);

    // 左腳（方塊，設定軸心在髖部方便擺動）
    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.65, 0.16), pantsMat);
    leftLeg.position.set(-0.11, 0.35, 0);
    leftLeg.castShadow = true;
    group.add(leftLeg);

    // 右腳（方塊）
    const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.65, 0.16), pantsMat);
    rightLeg.position.set(0.11, 0.35, 0);
    rightLeg.castShadow = true;
    group.add(rightLeg);

    // 將左右腳存進 userData 供動畫迴圈控制走路擺動
    group.userData = { leftLeg, rightLeg };
    return group;
  }

  // 建立低多邊形腳踏車與騎士模型
  createCyclistMesh(bikeColor, shirtColor) {
    const group = new THREE.Group();
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1d1e22 });
    const frameMat = new THREE.MeshStandardMaterial({ color: bikeColor });
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xffcdb2 });

    // 前輪與後輪（扁平圓柱體模擬輪胎）
    const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.08, 12);
    // 旋轉輪胎使其立起並朝向 Z 軸前進方向
    wheelGeo.rotateZ(Math.PI / 2);

    const frontWheel = new THREE.Mesh(wheelGeo, wheelMat);
    frontWheel.position.set(0, 0.32, 0.55);
    frontWheel.castShadow = true;
    group.add(frontWheel);

    const backWheel = new THREE.Mesh(wheelGeo, wheelMat);
    backWheel.position.set(0, 0.32, -0.55);
    backWheel.castShadow = true;
    group.add(backWheel);

    // 車身主樑（方塊）
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 1.1), frameMat);
    frame.position.set(0, 0.52, 0);
    frame.castShadow = true;
    group.add(frame);

    // 車把手（橫向圓柱）
    const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 6), frameMat);
    handleBar.rotation.z = Math.PI / 2;
    handleBar.position.set(0, 0.85, 0.45);
    handleBar.castShadow = true;
    group.add(handleBar);

    // 騎士身體（略微前傾的方塊）
    const riderBody = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.5, 0.22), shirtMat);
    riderBody.position.set(0, 0.95, -0.05);
    riderBody.rotation.x = 0.25;
    riderBody.castShadow = true;
    group.add(riderBody);

    // 騎士頭部（球體）
    const riderHead = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), skinMat);
    riderHead.position.set(0, 1.38, 0.08);
    riderHead.castShadow = true;
    group.add(riderHead);

    return group;
  }

  // 初始化所有行人與腳踏車騎士的路徑任務
  initAgents() {
    const y = 1.2; // 平台與橋面的統一高度

    // 定義路人與腳踏車的起點（start）、終點（end）與移動速度
    const agentConfigs = [
      // 腳踏車騎士 1：從平台 1 騎過橋樑到平台 2，並來回穿梭
      {
        type: 'cyclist',
        start: new THREE.Vector3(-10, y, -8),
        end: new THREE.Vector3(10, y, -8),
        speed: 4.2,
        bikeColor: 0xe63946,
        shirtColor: 0xf1faee
      },
      // 腳踏車騎士 2：從平台 2 騎過斜橋到平台 3
      {
        type: 'cyclist',
        start: new THREE.Vector3(8, y, -2),
        end: new THREE.Vector3(3, y, 4.5),
        speed: 3.8,
        bikeColor: 0x3a86ff,
        shirtColor: 0xffbe0b
      },
      // 行人 1：從平台 3 走到平台 1
      {
        type: 'pedestrian',
        start: new THREE.Vector3(-3, y, 4.5),
        end: new THREE.Vector3(-8, y, -2),
        speed: 1.8,
        shirtColor: 0xff006e
      },
      // 行人 2：在平台 3 上散步（從左側走到右側）
      {
        type: 'pedestrian',
        start: new THREE.Vector3(-5, y, 8.5),
        end: new THREE.Vector3(5, y, 8.5),
        speed: 1.5,
        shirtColor: 0x06d6a0
      },
      // 行人 3：在平台 1 上散步
      {
        type: 'pedestrian',
        start: new THREE.Vector3(-12, y, -6),
        end: new THREE.Vector3(-6, y, -10),
        speed: 1.4,
        shirtColor: 0x8338ec
      }
    ];

    // 根據設定建立每個角色並加入場景與追蹤陣列
    agentConfigs.forEach(cfg => {
      const mesh = cfg.type === 'cyclist'
        ? this.createCyclistMesh(cfg.bikeColor, cfg.shirtColor)
        : this.createPedestrianMesh(cfg.shirtColor);

      // 設定初始位置在起點
      mesh.position.copy(cfg.start);
      // 讓角色正面朝向終點方向
      mesh.lookAt(cfg.end);
      this.scene.add(mesh);

      // 儲存角色狀態資料
      this.agents.push({
        mesh: mesh,
        type: cfg.type,
        start: cfg.start.clone(),
        end: cfg.end.clone(),
        speed: cfg.speed,
        toEnd: true, // true 代表正從起點前往終點，false 代表折返
        walkTime: Math.random() * 10 // 隨機初始步伐相位，避免所有人同手同腳
      });
    });
  }

  // 每幀更新所有行人與腳踏車的移動與動畫
  update(dt) {
    this.agents.forEach(agent => {
      // 決定當前目標點（前往終點或返回起點）
      const target = agent.toEnd ? agent.end : agent.start;
      // 計算目前位置到目標點的向量與距離
      const dir = new THREE.Vector3().subVectors(target, agent.mesh.position);
      const dist = dir.length();

      // 計算這一幀要移動的距離
      const step = agent.speed * dt;

      // 判斷是否已經抵達目標點
      if (dist <= step) {
        // 對齊目標點座標並反轉行進方向（實現從 A 點到 B 點再折返的循環）
        agent.mesh.position.copy(target);
        agent.toEnd = !agent.toEnd;
        const nextTarget = agent.toEnd ? agent.end : agent.start;
        agent.mesh.lookAt(nextTarget);
      } else {
        // 朝目標方向前進
        dir.normalize();
        agent.mesh.position.addScaledVector(dir, step);
        agent.mesh.lookAt(target);
      }

      // 如果是行人，加上雙腳擺動與身體微幅上下起伏的走路動畫
      if (agent.type === 'pedestrian') {
        agent.walkTime += dt * agent.speed * 5;
        const swing = Math.sin(agent.walkTime) * 0.45;
        agent.mesh.userData.leftLeg.rotation.x = swing;
        agent.mesh.userData.rightLeg.rotation.x = -swing;
        // 走路時的輕微彈跳感
        agent.mesh.position.y = 1.2 + Math.abs(Math.cos(agent.walkTime)) * 0.05;
      }
    });
  }

  // 執行 Three.js 畫面渲染
  render() {
    this.renderer.render(this.scene, this.camera);
  }

  // 處理瀏覽器視窗縮放事件
  onResize(width, height) {
    // 更新攝影機長寬比
    this.camera.aspect = width / height;
    // 重新計算攝影機投影矩陣
    this.camera.updateProjectionMatrix();
    // 更新渲染器尺寸
    this.renderer.setSize(width, height);
  }
}
