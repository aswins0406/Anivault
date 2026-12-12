import { useLayoutEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

function useScrollRestore(ready = true) {
  const location = useLocation();
  const restoredKey = useRef(null);

  useLayoutEffect(() => {
    if (!ready) return;

    const key = `scroll:${location.key}`;

    if (restoredKey.current !== key) {
      const savedPosition = sessionStorage.getItem(key);

      if (savedPosition !== null) {
        window.scrollTo({
          top: Number(savedPosition),
          left: 0,
          behavior: "instant",
        });
      }

      restoredKey.current = key;
    }

    function savePosition() {
      sessionStorage.setItem(key, String(window.scrollY));
    }

    window.addEventListener("scroll", savePosition, {
      passive: true,
    });

    return () => {
      window.removeEventListener("scroll", savePosition);
    };
  }, [location.key, ready]);
}

export default useScrollRestore;