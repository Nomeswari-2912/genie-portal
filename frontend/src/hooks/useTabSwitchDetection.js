import { useEffect, useRef, useState } from "react";

export function useTabSwitchDetection({ onTabSwitch, onWindowBlur, enabled = true }) {
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [windowBlurCount, setWindowBlurCount] = useState(0);
  const isFullscreenRef = useRef(false);
  const lastVisibilityRef = useRef(document.visibilityState);
  const lastFocusRef = useRef(true);

  useEffect(() => {
    if (!enabled) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        // Tab switched or window minimized
        setTabSwitchCount((prev) => prev + 1);
        onTabSwitch?.({
          type: "visibility_change",
          timestamp: new Date().toISOString(),
          count: tabSwitchCount + 1,
        });
      }
      lastVisibilityRef.current = document.visibilityState;
    };

    const handleBlur = () => {
      setWindowBlurCount((prev) => prev + 1);
      onWindowBlur?.({
        type: "window_blur",
        timestamp: new Date().toISOString(),
        count: windowBlurCount + 1,
      });
      lastFocusRef.current = false;
    };

    const handleFocus = () => {
      lastFocusRef.current = true;
    };

    const handleFullscreenChange = () => {
      isFullscreenRef.current = !!document.fullscreenElement;
      if (!isFullscreenRef.current && document.visibilityState === "visible") {
        // Exited fullscreen while visible
        onTabSwitch?.({
          type: "fullscreen_exit",
          timestamp: new Date().toISOString(),
        });
      }
    };

    const handleBeforeUnload = (event) => {
      // Attempt to leave the page
      event.preventDefault();
      event.returnValue = "";
      onTabSwitch?.({
        type: "before_unload",
        timestamp: new Date().toISOString(),
      });
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleBlur);
    window.addEventListener("focus", handleFocus);
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [enabled, onTabSwitch, onWindowBlur, tabSwitchCount, windowBlurCount]);

  return {
    tabSwitchCount,
    windowBlurCount,
    isFullscreen: isFullscreenRef.current,
  };
}
