$(function () {
  /* 기본 설정 */
  const MAX_BLUR = 12;
  const MIN_OPACITY = 0.08;

  // 평소 오브젝트 밝기 조절 (0 = 완전 검정, 0.24 = 연한 차콜 그레이)
  const BASE_BRIGHTNESS = 0.24;

  const FADE_TIME = 1050;
  const RESTORE_TIME = 850;

  const TITLE_MAX_BLUR = 12;
  const TITLE_MIN_OPACITY = 0.12;

  const SPREAD = 0.38;
  const SPREAD_RADIUS = 175;

  const LINE_DRAW_TIME = 3200;

  const $poster = $(".poster");

  /* 블러 진행 함수 */
  function approach(obj, target, dt) {
    const duration = obj.progress < target ? FADE_TIME : RESTORE_TIME;
    const step = dt / duration;

    if (obj.progress < target) {
      obj.progress = Math.min(target, obj.progress + step);
    } else {
      obj.progress = Math.max(target, obj.progress - step);
    }
  }

  /* 블러 및 기본 색상 적용 함수 */
  function render(obj, maxBlur, minOpacity, baseBrightness = 0) {
    const p = obj.progress;
    const blurStr = p > 0.001 ? `blur(${(p * maxBlur).toFixed(2)}px)` : "";
    const brightStr =
      baseBrightness > 0
        ? `brightness(${1 + baseBrightness}) contrast(0.85)`
        : "";
    const combinedFilter = [brightStr, blurStr].filter(Boolean).join(" ");

    obj.$el.css({
      filter: combinedFilter || "none",
      opacity: (1 - p * (1 - minOpacity)).toFixed(3),
    });
  }

  /* 1. 오브젝트 hover (lamp는 호버 블러에서 제외) */
  const items = $(".item")
    .map(function () {
      return {
        $el: $(this),
        progress: 0,
        hovering: false,
      };
    })
    .get();

  items.forEach((item) => {
    // lamp는 마우스를 올려도 흐려지거나 사라지지 않게 제외
    if (item.$el.hasClass("item--lamp")) return;

    item.$el
      .on("mouseenter", () => {
        item.hovering = true;
      })
      .on("mouseleave", () => {
        item.hovering = false;
      });
  });

  /* 2. 제목 글자별 인터랙션 */
  const chars = [];

  $(".title .line").each(function () {
    const $line = $(this);
    const label = $line.text().trim();

    $line.empty();

    [...label].forEach((ch) => {
      const $char = $('<span class="char"></span>').text(ch).appendTo($line);

      chars.push({
        $el: $char,
        el: $char[0],
        progress: 0,
      });
    });
  });

  /* 마우스 위치 */
  const mouse = {
    x: -9999,
    y: -9999,
  };

  /* 3. 별 움직임 */
  $poster.on("mousemove", function (e) {
    mouse.x = e.clientX;
    mouse.y = e.clientY;

    const rect = $poster[0].getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;

    // 첫 번째 별
    $(".item--star1").css(
      "transform",
      `translate(${(nx * 13).toFixed(1)}px, ${(ny * 10).toFixed(1)}px)`,
    );

    // 두 번째 별
    $(".item--star2").css(
      "transform",
      `translate(${(nx * -9).toFixed(1)}px, ${(ny * -7).toFixed(1)}px)`,
    );

    // 세 번째 별
    $(".item--star3").css(
      "transform",
      `translate(${(nx * 6).toFixed(1)}px, ${(ny * 8).toFixed(1)}px)`,
    );
  });

  // 마우스가 포스터를 벗어나면 별 원위치
  $poster.on("mouseleave", function () {
    mouse.x = -9999;
    mouse.y = -9999;

    $(".item--star1, .item--star2, .item--star3").css(
      "transform",
      "translate(0, 0)",
    );
  });

  /* 4. 조명 클릭 시 선 그리기 */
  const linePaths = $(".squiggle__path").toArray();

  const lineStates = linePaths.map((path) => {
    const length = path.getTotalLength();

    path.style.strokeDasharray = `${length} ${length + 2}`;
    path.style.strokeDashoffset = length;

    return {
      path,
      length,
      p: 0,
    };
  });

  let lineOn = false;

  function renderLines() {
    lineStates.forEach((state) => {
      state.path.style.strokeDashoffset = state.length * (1 - state.p);
    });
  }

  // 조명을 클릭할 때마다 선 표시/숨김
  $(".item--lamp").on("click", function () {
    // 클릭 유도 흔들림 애니메이션 정지 (CSS에 .is-clicked 적용 시)
    $(this).addClass("is-clicked");

    lineOn = !lineOn;
    const target = lineOn ? 1 : 0;

    lineStates.forEach((state) => {
      $(state)
        .stop(true)
        .animate(
          { p: target },
          {
            duration: Math.max(1, LINE_DRAW_TIME * Math.abs(target - state.p)),
            easing: "swing",
            step: renderLines,
          },
        );
    });
  });

  /* 5. 애니메이션 루프 */
  let last = performance.now();

  function tick(now) {
    const dt = now - last;
    last = now;

    /* 오브젝트 블러 및 색상 톤 유지 */
    items.forEach((item) => {
      approach(item, item.hovering ? 1 : 0, dt);
      render(item, MAX_BLUR, MIN_OPACITY, BASE_BRIGHTNESS);
    });

    /* 마우스가 닿은 제목 글자 찾기 */
    let hovered = null;

    chars.forEach((char) => {
      const r = char.el.getBoundingClientRect();

      char.cx = r.left + r.width / 2;
      char.cy = r.top + r.height / 2;

      if (
        mouse.x >= r.left &&
        mouse.x <= r.right &&
        mouse.y >= r.top &&
        mouse.y <= r.bottom
      ) {
        hovered = char;
      }
    });

    /* 제목 주변 글자까지 흐려지는 효과 */
    chars.forEach((char) => {
      let target = 0;

      if (hovered) {
        if (char === hovered) {
          target = 1;
        } else {
          const distance = Math.hypot(
            char.cx - hovered.cx,
            char.cy - hovered.cy,
          );
          target = SPREAD * Math.max(0, 1 - distance / SPREAD_RADIUS);
        }
      }

      approach(char, target, dt);
      render(char, TITLE_MAX_BLUR, TITLE_MIN_OPACITY);
    });

    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
});
