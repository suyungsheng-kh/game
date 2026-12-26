// 讓遊戲舞台依視窗高度自動縮小，下緣不會超出螢幕（投影機、筆電常見的 1280×720 也適用）。
// 除極限彈幕外八款各有一份，內容相同，修改時請一起更新。
import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, RefObject } from 'react';

const BOTTOM_GAP = 10;
/** 視窗太矮（例如手機橫放）時，舞台至少保留的高度，此時改用捲動 */
const MIN_STAGE_HEIGHT = 300;

export function useStageFit(aspect: number): [RefObject<HTMLDivElement | null>, CSSProperties] {
  const ref = useRef<HTMLDivElement | null>(null);
  const [fitWidth, setFitWidth] = useState<number | null>(null);

  useLayoutEffect(() => {
    const measure = () => {
      const el = ref.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      const floor = Math.min(MIN_STAGE_HEIGHT, window.innerHeight - 24);
      const height = Math.max(floor, window.innerHeight - top - BOTTOM_GAP);
      setFitWidth(Math.floor(height * aspect));
    };
    measure();
    // 舞台上方的說明、提示列換行或展開時也要重新計算
    const observer = new ResizeObserver(measure);
    if (ref.current?.parentElement) observer.observe(ref.current.parentElement);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [aspect]);

  return [ref, fitWidth === null ? {} : { maxWidth: fitWidth }];
}
