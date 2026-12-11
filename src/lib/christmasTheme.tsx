"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";

interface ChristmasThemeContextValue {
  christmasEnabled: boolean;
  setChristmasEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  toggleChristmas: () => void;
}

const ChristmasThemeContext = createContext<ChristmasThemeContextValue>({
  christmasEnabled: true,
  setChristmasEnabled: () => {},
  toggleChristmas: () => {},
});

export function ChristmasThemeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [christmasEnabled, setChristmasEnabled] = useState(true);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.dataset.christmas = christmasEnabled ? "on" : "off";
    }
  }, [christmasEnabled]);

  const toggleChristmas = useCallback(() => {
    setChristmasEnabled((prev) => !prev);
  }, []);

  return (
    <ChristmasThemeContext.Provider
      value={{ christmasEnabled, setChristmasEnabled, toggleChristmas }}
    >
      {children}
    </ChristmasThemeContext.Provider>
  );
}

export function useChristmasTheme() {
  return useContext(ChristmasThemeContext);
}
