// Lái bằng cách nghiêng điện thoại. Không có cảm biến hoặc bị từ chối quyền thì game tự quay về lái bằng chạm.
const Tilt = (() => {
  const DEAD = 2.5, FULL = 16, RAD = Math.PI / 180;         // độ: dưới DEAD coi như giữ thẳng, tới FULL là lái hết cỡ
  const E = window.DeviceOrientationEvent, can = !!E && window.isSecureContext && matchMedia('(pointer: coarse)').matches;
  let want = true, asked = false, seen = -1e9, roll = 0, base = 0, tell = () => {};
  try { want = localStorage.getItem('boica.tilt') !== 'off'; } catch {}
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), live = () => performance.now() - seen < 1500;
  // Hướng của trọng lực so với cạnh phải màn hình. Cách này đúng cả khi cầm dọc, cầm ngang, dựng đứng hay nằm ngửa,
  // còn beta và gamma dùng riêng lẻ thì nhảy số khi máy gần dựng đứng.
  function lean(beta, gamma, angle) {
    const b = beta * RAD, g = gamma * RAD, ux = -Math.cos(b) * Math.sin(g), uy = Math.sin(b); let a = angle * RAD;
    if (Math.abs(Math.sin(a)) > .5 && ux * Math.sin(a) + uy * Math.cos(a) < -.35) a += Math.PI;   // máy báo ngược chiều ngang thì tự đảo lại
    return Math.asin(clamp(-(ux * Math.cos(a) - uy * Math.sin(a)), -1, 1)) / RAD;
  }
  function read(e) {
    if (e.beta == null || e.gamma == null) return;
    const r = lean(e.beta, e.gamma, typeof window.orientation === 'number' ? window.orientation : screen.orientation?.angle ?? 0), first = !live();
    seen = performance.now(); if (first) { roll = base = r; tell(); } else roll += (r - roll) * .4;
  }
  const listen = () => { removeEventListener('deviceorientation', read); addEventListener('deviceorientation', read); };
  if (can) listen();                                        // máy không cần hỏi quyền thì có số liệu ngay từ đây
  return {
    can, lean,
    get want() { return can && want; }, get live() { return can && want && live(); },
    toggle() { want = !want; try { localStorage.setItem('boica.tilt', want ? 'on' : 'off'); } catch {} return want; },
    // iPhone và Chrome mới chỉ cho hỏi quyền ngay trong lúc người chơi bấm nút. Trả về false khi bị từ chối.
    async ask() {
      if (!can || !want || live() || asked || !E.requestPermission) return true;
      asked = true; try { const r = await E.requestPermission(); if (r === 'granted') listen(); else if (r === 'prompt') asked = false; return r !== 'denied' || live(); } catch { asked = false; return true; }
    },
    center() { base = clamp(roll, -30, 30); },              // lấy tư thế đang cầm làm điểm giữa
    follow(dt) { base += (clamp(roll, -30, 30) - base) * Math.min(1, dt * 4); },
    steer() { const d = roll - base, m = Math.abs(d) - DEAD; return m <= 0 ? 0 : Math.sign(d) * Math.min(1, m / (FULL - DEAD)); },
    onlive(f) { tell = f; },
  };
})();
