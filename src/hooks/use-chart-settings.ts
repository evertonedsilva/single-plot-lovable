import { useState } from "react";
import { DEFAULT_CHART, FONTS, type ElementColors, type FitPosition } from "@/lib/chart-options";
import type { Decimal } from "@/lib/number-format";
import type { ModelKind } from "@/lib/regression";

/** Everything the user can change about the chart (the data columns are kept elsewhere). */
export function useChartSettings() {
  const [bars, setBars] = useState<boolean>(DEFAULT_CHART.bars);
  const [points, setPoints] = useState<boolean>(DEFAULT_CHART.points);
  const [lines, setLines] = useState<boolean>(DEFAULT_CHART.lines);
  const [logX, setLogX] = useState(false);
  const [logY, setLogY] = useState(false);
  const [model, setModel] = useState<ModelKind>("none");
  const [degree, setDegree] = useState(2);
  const [title, setTitle] = useState("");
  const [font, setFont] = useState<keyof typeof FONTS>(DEFAULT_CHART.font);
  const [fontSize, setFontSize] = useState<number>(DEFAULT_CHART.fontSize);
  const [elementColors, setElementColors] = useState<ElementColors>({});
  const [lineWidth, setLineWidth] = useState<number>(DEFAULT_CHART.lineWidth);
  const [curveWidth, setCurveWidth] = useState<number>(DEFAULT_CHART.curveWidth);
  const [dotSize, setDotSize] = useState<number>(DEFAULT_CHART.dotSize);
  const [barWidth, setBarWidth] = useState<number>(DEFAULT_CHART.barWidth);
  const [showFit, setShowFit] = useState<boolean>(DEFAULT_CHART.showFit);
  const [position, setPosition] = useState<FitPosition>(DEFAULT_CHART.position);
  const [decimal, setDecimal] = useState<Decimal>(".");
  const [plotWidth, setPlotWidth] = useState<number | null>(null); // px; null = automatic
  const [plotHeight, setPlotHeight] = useState<number | null>(null);

  return {
    bars,
    setBars,
    points,
    setPoints,
    lines,
    setLines,
    logX,
    setLogX,
    logY,
    setLogY,
    model,
    setModel,
    degree,
    setDegree,
    title,
    setTitle,
    font,
    setFont,
    fontSize,
    setFontSize,
    elementColors,
    setElementColors,
    lineWidth,
    setLineWidth,
    curveWidth,
    setCurveWidth,
    dotSize,
    setDotSize,
    barWidth,
    setBarWidth,
    showFit,
    setShowFit,
    position,
    setPosition,
    decimal,
    setDecimal,
    plotWidth,
    setPlotWidth,
    plotHeight,
    setPlotHeight,
  };
}

export type ChartSettings = ReturnType<typeof useChartSettings>;
