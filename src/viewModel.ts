"use strict";

/**
 * 棒の並びを組み立てる。DataView の読み替えは data.ts。
 *
 * 棒は「合計」と「増減」の 2 種類だけ（docs/waterfall.md の「設計」）。
 * - 合計の棒：軸から立つ。起点・イベントの値・小計・最後の合計
 * - 増減の棒：直前までの累計から浮く。項目ごとの差や値（まとめたものは「その他」）。系列があれば系列の色で積む
 *
 * 形は入っている枠から決める。
 * - 比べる（形 1）：値にメジャーが 2 つ以上、またはイベント＋値 1 つ。イベントの合計 → 差 → イベントの合計
 * - 合流（形 2）：値 1 つ。項目の値 → 最後の合計
 * - 起点（形 3・5）：起点＋値 1 つ。起点 → 項目の値 → 最後の合計（起点＋増減）
 * - 小計（形 4）：どの形にも付く。小計の列の値が同じ項目をまとめ、その最後に累計の棒を立てる
 *
 * どの形でも、増減の合計 ＝ 最後の合計 − 最初の合計 になる（検算できる形）。
 */

import { REFERENCE_LABEL_TEXTS, ReferenceLineStyle, referenceLabelOf, referenceLineStyleOf, referenceLineSvgStyle, VALUE_SHADE_REGIONS } from "./shared/referenceLine";
import { PlotAreaFill, plotAreaFillOf } from "./shared/plotArea";
import powerbi from "powerbi-visuals-api";
import { ColorOrder } from "./shared/colorOrder";
import { scaleLinear } from "d3-scale";
import { formattingSettings } from "powerbi-visuals-utils-formattingmodel";

import {
    BREAK_STYLES,
    BreakStyle,
    CONNECT_MODES,
    DEFAULT_FONT_FAMILY,
    DEFAULT_LABEL_BACKGROUND,
    DEFAULT_LABEL_BACKGROUND_TRANSPARENCY,
    DEFAULT_OTHERS_LABEL,
    DEFAULT_TOTAL_LABEL,
    DataDrivenFormat,
    LABEL_ORIENTATIONS,
    LABEL_POSITIONS,
    TITLE_STYLES,
    LINE_STYLES,
    LegendPosition,
    legendPlacementValue,
    ORDERS,
    ORIENTATIONS,
    ORIGIN_MODES,
    Orientation,
    RATE_TYPES,
    SUBTOTAL_STYLES,
    SubtotalStyle,
    VisualFormattingSettingsModel,
    dropdownValue,
} from "./settings";
import { legendRowsOf } from "./shared/legend";
import { Formatter, LEVEL_SEPARATOR, ParsedItem, Parsed, parse } from "./data";
import { formatValue, resolveUnit, unitBadgeOf } from "./unitUtils";
import { ticksUpTo, tickCountOf, boundOf, niceDomain } from "./shared/ticks";
import { numberFormatOf, savedChoiceIndex } from "./shared/dataValue";
import { gridDashOf, lineCapOf, lineStrokeOf, CUSTOM_LINE_STYLE } from "./shared/gridlines";
import { SCROLL_STARTS } from "./shared/scrollStart";
import { HighContrastColors, highContrastOf } from "./shared/highContrast";
import { clampFontSize } from "./shared/textStyle";
import { DRILL_PATH_SEPARATOR, SERIES_TRUNCATED_TITLE, SERIES_TRUNCATED_NOTICE } from "./shared/warnings";
import { blend } from "./shared/color";
import { Halo, haloOf, NO_HALO } from "./shared/halo";
import { formatSigned, shownSignOf, toneOf, NEGATIVE_STYLES, SignStyle, ZERO_STYLES, TONE_MODES, sentimentTextColors, ownToneColor, DEFAULT_GOOD_COLOR, DEFAULT_BAD_COLOR, formatPercent, sameRateOf, sameSectionSignOf, withSectionSign, formatSectionTick, SIGN_STYLE_DEFAULTS, someGroupingOf, groupingOf } from "./shared/numberFormat";
import { maxOf, minOf } from "./shared/minMax";

export { tickCountOf, gridDashOf, blend, boundOf };

import DataView = powerbi.DataView;
import DataViewObject = powerbi.DataViewObject;
import IVisualHost = powerbi.extensibility.visual.IVisualHost;
import ISandboxExtendedColorPalette = powerbi.extensibility.ISandboxExtendedColorPalette;
import ISelectionId = powerbi.visuals.ISelectionId;

export { BLANK_TEXT, LEVEL_SEPARATOR } from "./data";

export const SHAPES = { compare: "compare", merge: "merge", origin: "origin" } as const;
export type Shape = (typeof SHAPES)[keyof typeof SHAPES];

/**
 * 棒の種類。total = 合計（軸から立つ）、increase・decrease・others = 増減（累計から浮く）、
 * subtotal = 比べる形の小計（左端の合計からその段階までの差。浮いた棒で、累計は進めない）
 */
export const BAR_KINDS = {
    total: "total",
    increase: "increase",
    decrease: "decrease",
    others: "others",
    subtotal: "subtotal",
} as const;
export type BarKind = (typeof BAR_KINDS)[keyof typeof BAR_KINDS];

/** 合計の棒の中身。event = イベントの値、origin = 起点、subtotal = 小計、final = 最後の合計 */
export type TotalRole = "event" | "origin" | "subtotal" | "final";

export interface TooltipItem {
    displayName: string;
    value: string;
}

/** ツールヒントを出すもの（棒、目標の線）。選ぶ ID が無ければ空 */
export interface TooltipTarget {
    tooltip: TooltipItem[];
    selectionIds: ISelectionId[];
}

/** 棒の中の 1 区画。系列が無ければ棒 1 本に 1 つ */
export interface Segment {
    /** 積み始め（正の区画は下端、負の区画は上端） */
    from: number;
    /** 積み終わり */
    to: number;
    color: string;
    /** 系列の添字。系列が無ければ null */
    series: number | null;
    /** ハイライトの該当分の終わり（from から積む）。ハイライトが無い・該当しなければ null */
    highlightTo: number | null;
    selectionIds: ISelectionId[];
}

export interface Bar {
    /** React の key。形・区切り・項目で一意 */
    key: string;
    kind: BarKind;
    /** 合計の棒の中身。増減の棒は null */
    totalRole: TotalRole | null;
    /** 軸の名前。項目は一番下のレベルの名前 */
    label: string;
    /** 「すべて展開」のときの上の階層の名前（" / " でつなぐ）。無ければ空 */
    parentLabel: string;
    /** 読み上げ・ツールヒント用の名前（上の階層から） */
    fullLabel: string;
    /** 累計の始まり。合計の棒は 0 */
    from: number;
    /** 累計の終わり。合計の棒は値 */
    to: number;
    /** 増減の棒は増減、合計の棒は値 */
    value: number;
    /** データ ラベル（表示単位で書式化済み） */
    labelText: string;
    /** 値の文字を符号で塗る色（「符号の色」）。塗らなければ空か無し。合計には付けない */
    labelToneColor?: string;
    /** 率（書式で選んだとき）。無ければ空 */
    rateText: string;
    /** 棒の色（系列で積むときは区画ごとの色が segments にある） */
    color: string;
    segments: Segment[];
    /** ハイライトがあって、この棒が全部は該当しない（薄く描いて該当分を重ねる） */
    dimmed: boolean;
    /** 選択に使う ID。項目は行ごと。選べない棒は空 */
    selectionIds: ISelectionId[];
    tooltip: TooltipItem[];
}

export interface Tick {
    value: number;
    label: string;
}

export interface AxisInfo {
    min: number;
    max: number;
    ticks: Tick[];
    /**
     * 合計の棒を切ったか。bottom = 軸の最小が 0 より大きい（正の合計の棒の根元を切った）、
     * top = 軸の最大が 0 より小さい（負の合計の棒の根元を切った）、none = 0 が軸に入っている
     */
    cut: "none" | "bottom" | "top";
    /** 目盛りの本数を決め直す（範囲は変えない）。標準と同じく、描く範囲の長さで本数の上限を決めるために、長さが決まった後で呼ぶ */
    ticksFor?: (count: number) => Tick[];
    /** 最小値・最大値を自動で決めたか（書式の最小値・最大値が空）。自動の端だけ、棒の外のラベルの分を延ばしてよい（layout） */
    autoEnds: { min: boolean; max: boolean };
    /**
     * 同じ値から、範囲を丸める目盛りの本数の目安 count で組み直した軸（丸めないとき・端を決めたときは同じ範囲）。標準と同じく、
     * 描く範囲の長さで決まる本数（目盛りと同じ本数）で丸めるために、長さが決まった後で呼ぶ（layout）
     */
    roundedWith?: (count: number) => AxisInfo;
    /** 範囲を丸めた目盛りの本数の目安（丸めるときだけ）。丸め直しが落ち着かないときは、目盛りもこの本数で引く（layout の layoutRounded） */
    roundCount?: number;
}

export interface LegendItem {
    name: string;
    color: string;
    /** 系列を選ぶ ID。増加・減少などの項目は null */
    selectionId: ISelectionId | null;
    /** 系列か、棒の種類（増加・減少・合計・その他）か、目標の線 */
    kind: "series" | BarKind | "target";
    /** 目標の線の印（線の太さと種類。グラフの線と同じ種類で、凡例では太さを 3px までにする）。棒の項目は無し */
    line?: { width: number; dash: string | null; cap?: "round" | "square" | "butt" };
}

/** 凡例の印の線の太さの上限（太い線は凡例の行に収まらない） */
const LEGEND_LINE_MAX = 3;

/**
 * 凡例の名前（標準と同じ「増加・減少・合計」）。小計は凡例に出さない
 * （ユーザー、2026-09-20「あえて小計の凡例はつけないっていう手もあり？色は他とおなじでしょ？透明度だけだよね」）。
 * 見分けは、棒の名前・太字のラベル・区切りの終わりに立つこと・薄さで付く
 */
export const LEGEND_NAMES = { increase: "増加", decrease: "減少", total: "合計" } as const;

export interface TargetLine {
    value: number;
    /** 目標は目標のメジャーの表示名、定数線は書式の名前（空もある）。凡例に出す名前 */
    name: string;
    /** グラフの中に出す名前と値（書式で選ぶ。目標は既定で出さない）。空なら出さない */
    label: string;
    /** 線にマウスを当てたときのツールヒント（名前と、モデルの書式の値）。空なら出さない */
    tooltip: TooltipItem[];
    color: string;
    width: number;
    dash: string | null;
    /** 線の端の形（点線は丸い端で点にする） */
    cap?: "round" | "square" | "butt";
}

/** 定数線。見た目は shared/referenceLine.ts の部品。shadeRegion は網掛けを値の小さい側・大きい側のどちらに塗るか */
export interface ConstantLine extends TargetLine {
    style: ReferenceLineStyle;
    shadeRegion: "below" | "above";
}

/** 文字の見た目。size はポイント（描画でピクセルに直す）。color が空なら自動 */
export interface TextStyle {
    family: string;
    size: number;
    bold: boolean;
    italic: boolean;
    underline: boolean;
    color: string;
}

export interface AxisTitle {
    text: string;
    font: TextStyle;
}

export interface ViewStyle {
    orientation: Orientation;
    /** 軸を切った印の形 */
    breakStyle: BreakStyle;
    connectors: { show: boolean; color: string; width: number; dash: string | null; cap?: "round" | "square" | "butt" };
    dataLabels: {
        show: boolean;
        /** color が空なら自動（棒の外は灰色、棒の中は棒の色に合わせて白か黒） */
        font: TextStyle;
        /** 合計・小計の棒のラベル。color が空なら値のラベルと同じ（それも空なら自動） */
        totalFont: TextStyle;
        orientation: "horizontal" | "vertical";
        position: string;
        /** 背景。出さなければ null */
        background: { color: string; opacity: number } | null;
        /** 文字の縁（幅 0 なら付けない） */
        halo: Halo;
    };
    categoryAxis: {
        show: boolean;
        font: TextStyle;
        /** 合計・小計の棒の項目名 */
        totalFont: TextStyle;
        /** 項目名に使う大きさの上限（ビュー全体に対する割合 0〜1）。縦向きは高さ、横向きは幅 */
        maxShare: number;
        /** 帯の最小の幅（px）。これより狭くなるとスクロールする。0 ならスクロールしない */
        minCategoryWidth: number;
        /** はみ出してスクロールするとき、開いたときにどこから見せるか（start・end） */
        scrollStart: string;
        title: AxisTitle | null;
    };
    valueAxis: {
        show: boolean;
        font: TextStyle;
        switchPosition: boolean;
        invert: boolean;
        title: AxisTitle | null;
        /** 目盛りの本数の目安。0 なら自動（描く範囲の長さで決める） */
        tickCount: number;
        /** 単位ラベルの位置（目盛りの列の端か、描く範囲の右上） */
        unitPosition: "valueAxisTop" | "plotTopRight";
        /** 単位ラベルの文字 */
        unitFont: TextStyle;
    };
    gridlines: { show: boolean; color: string; opacity: number; width: number; dash: string | null; cap?: "round" | "square" | "butt" };
    /** プロット領域の背景色。塗らないなら null（ハイコントラストでも塗らない） */
    plotArea: PlotAreaFill | null;
    /** rows は上下に置いたときに並べる行の数（1 か 2。左右に置いたときは効かない） */
    legend: { show: boolean; position: LegendPosition; rows: number; font: TextStyle; title: string };
    /** cornerRadius：棒の角丸（px）。0 なら丸めない */
    columns: { categorySpacing: number; outerPadding: number | null; cornerRadius: number };
    /** 小計（比べる形）の見せ方。透かすときの濃さは subtotalOpacity */
    subtotalStyle: SubtotalStyle;
    /** 小計（比べる形）の棒の濃さ（1 − 透過性）。「透かす」のときだけ 1 未満。ハイコントラストでは 1（ほかの棒と同じ） */
    subtotalOpacity: number;
    /** 軸を切った印の塗り（背景と同じ色） */
    background: string;
    /** ハイコントラストのときの前景・背景・選択の色。そうでなければ null */
    highContrast: HighContrastColors | null;
}

export interface ViewModel {
    isEmpty: boolean;
    /** 描けないときに画面に出す文。isEmpty のときだけ使う */
    message: string;
    /** 値のフィールドは入っているのに行が 0 件（絞り込みで何も残らない）。案内も出さずに何も描かない */
    noData: boolean;
    /** 描けるが、知らせたいこと（行が落ちたなど）。無ければ空 */
    notice: string;
    shape: Shape | null;
    bars: Bar[];
    /** イベントの名前（形 1）。書式の左端・右端の選択肢になる。形 1 でなければ空 */
    events: string[];
    leftEvent: string;
    rightEvent: string;
    axis: AxisInfo;
    /** 値の軸の単位（(百万円) など）。出さないときは空 */
    unitBadge: string;
    /** ドリルダウンした位置（「事業A ＞ 製品A1」）。ドリルしていない・出さないときは空 */
    drillPath: string;
    /** 「画像としてコピー」のボタンを出すか */
    copyButton: boolean;
    legend: LegendItem[];
    target: TargetLine | null;
    /** 定数線（固定の値）。出さなければ null */
    constantLine: ConstantLine | null;
    hasHighlights: boolean;
    /** 行（項目）が上限（30,000）に達した（data.ts の ROW_LIMIT） */
    truncated: boolean;
    /** 系列が上限（2,000）に達した */
    seriesTruncated: boolean;
    /** 書式ペインに流し込むデータ次第の中身 */
    format: DataDrivenFormat;
    style: ViewStyle;
}

/** 階層が無いときの、形 1 の増減の棒の名前 */
export const DIFF_TEXT = "差";
export const CUMULATIVE_TEXT = "累計";

/** 軸を切るときの余白。棒の根元側を広めに取り、合計の棒の長さが読めるようにする */
const CUT_PAD_BELOW = 0.3;
const CUT_PAD_ABOVE = 0.1;
const TICK_COUNT = 5;
/** ハイライトの該当分が全部か（丸めの誤差を許す） */
const EPSILON = 1e-9;

export const LANDING_MESSAGE =
    "「カテゴリ」と「値」を入れてください。値にメジャーを 2 つ（計画・実績など）入れるか、「比較」と「値」を入れると、その差を項目ごとに並べます。";

export const TRUNCATED_NOTICE = "行が 30,000 件に達したので、先頭の 30,000 件で描いています。合計・小計・両端は読み込めた行で計算しています。フィルターで絞ってください。";

export { SERIES_TRUNCATED_TITLE, SERIES_TRUNCATED_NOTICE };
/** 行が上限に達したときの警告の題 */
export const TRUNCATED_TITLE = "すべての行を読み込めていません";

const RATE_NAMES: Record<string, string> = {
    [RATE_TYPES.growth]: "伸び率",
    [RATE_TYPES.contribution]: "寄与率",
    [RATE_TYPES.share]: "構成比",
};

function colorOf(slice: { value: { value: string } }): string {
    return slice.value?.value ?? "";
}

/** 線（つなぎの線・目標・定数線）の模様と端の形。共通の線の作り（lineStrokeOf）で、模様は線の幅に比例させる */
export function strokeOf(style: string, width: number): { dash: string | null; cap: "round" | "square" | "butt" } {
    const stroke = lineStrokeOf({ lineStyle: style, dashArray: "", dashCap: "", scaleWithWidth: true }, width);
    return { dash: stroke.dashArray ?? null, cap: stroke.lineCap };
}

/** ドリルダウンした位置の区切り */
export { DRILL_PATH_SEPARATOR };

const clamp = (value: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, value));
/** 数でなければ fallback（0 は 0 のまま） */
const finiteOr = (value: unknown, fallback: number): number => {
    const n = typeof value === "number" ? value : Number(value);
    return value === null || value === undefined || value === "" || !Number.isFinite(n) ? fallback : n;
};
/** 小計（比べる形）の透過性の既定（%） */
const DEFAULT_SUBTOTAL_TRANSPARENCY = 50;

/** FontControl の値。size はポイント */
function fontOf(control: formattingSettings.FontControl, color: string): TextStyle {
    return {
        family: control.fontFamily.value || DEFAULT_FONT_FAMILY,
        // 書式ペインの範囲（8〜60pt）に丸める
        size: clampFontSize(Number(control.fontSize.value) || 9, 9),
        bold: !!control.bold?.value,
        italic: !!control.italic?.value,
        underline: !!control.underline?.value,
        color,
    };
}

function styleOf(settings: VisualFormattingSettingsModel, host: IVisualHost): ViewStyle {
    const palette = host.colorPalette as ISandboxExtendedColorPalette;
    const hc = highContrastOf(palette);
    // ハイコントラストでは、文字・線はすべて前景色にする
    const ink = (color: string) => hc?.foreground ?? color;
    const connectorWidth = clamp(Number(settings.connectors.width.value) || 1, 0.5, 10);
    const labels = settings.dataLabels;
    const gridWidth = clamp(Number(settings.gridlines.horizontalWidth.value) || 1, 0.5, 10);
    const gridStyle = dropdownValue(settings.gridlines.horizontalStyle, LINE_STYLES.dotted);
    const gridCustom = {
        dashArray: settings.gridlines.horizontalDashArray.value ?? "",
        dashCap: dropdownValue(settings.gridlines.horizontalDashCap, "none"),
    };
    const outerPadding = settings.columns.outerPadding.value;
    const subtotalValue = dropdownValue(settings.columns.subtotalStyle, SUBTOTAL_STYLES.outline);
    const subtotalStyle: SubtotalStyle = (Object.values(SUBTOTAL_STYLES) as string[]).includes(subtotalValue)
        ? (subtotalValue as SubtotalStyle)
        : SUBTOTAL_STYLES.outline;
    const valueFont = fontOf(settings.valueAxis.font, ink(colorOf(settings.valueAxis.labelColor) || "#605E5C"));
    return {
        orientation:
            dropdownValue(settings.layout.orientation, ORIENTATIONS.vertical) === ORIENTATIONS.horizontal
                ? ORIENTATIONS.horizontal
                : ORIENTATIONS.vertical,
        breakStyle: ((value) => (value === BREAK_STYLES.wave || value === BREAK_STYLES.none ? value : BREAK_STYLES.slash))(
            dropdownValue(settings.valueAxis.breakStyle, BREAK_STYLES.slash)
        ),
        connectors: {
            show: settings.connectors.show.value ?? true,
            color: ink(colorOf(settings.connectors.color) || palette.foregroundNeutralTertiary?.value || "#A19F9D"),
            width: connectorWidth,
            ...strokeOf(dropdownValue(settings.connectors.lineStyle, LINE_STYLES.solid), connectorWidth),
        },
        dataLabels: {
            show: labels.show.value ?? false,
            // 空は自動のまま渡す（描画で棒の中か外かで決める）。ハイコントラストは前景色
            font: fontOf(labels.font, hc ? hc.foreground : colorOf(labels.color)),
            totalFont: fontOf(labels.totalFont, hc ? hc.foreground : colorOf(labels.totalColor) || colorOf(labels.color)),
            orientation:
                dropdownValue(labels.orientation, LABEL_ORIENTATIONS.horizontal) === LABEL_ORIENTATIONS.vertical ? "vertical" : "horizontal",
            position: dropdownValue(labels.position, LABEL_POSITIONS.auto),
            background:
                (labels.backgroundShow.value ?? false) && !hc
                    ? {
                          color: colorOf(labels.backgroundColor) || DEFAULT_LABEL_BACKGROUND,
                          opacity: (100 - clamp(finiteOr(labels.backgroundTransparency.value, DEFAULT_LABEL_BACKGROUND_TRANSPARENCY), 0, 100)) / 100,
                      }
                    : null,
            // ハイコントラストでは縁を付けない（前景色と背景色の 2 色で描く）
            halo: hc ? NO_HALO : haloOf(labels.haloShow.value, colorOf(labels.haloColor), labels.haloWidth.value),
        },
        categoryAxis: {
            show: settings.categoryAxis.show.value ?? true,
            font: fontOf(settings.categoryAxis.font, ink(colorOf(settings.categoryAxis.labelColor) || "#605E5C")),
            totalFont: fontOf(
                settings.categoryAxis.totalFont,
                ink(colorOf(settings.categoryAxis.totalColor) || colorOf(settings.categoryAxis.labelColor) || "#605E5C")
            ),
            maxShare: clamp(Number(settings.categoryAxis.maxHeight.value) || 25, 5, 100) / 100,
            minCategoryWidth: clamp(Number(settings.categoryAxis.minCategoryWidth.value) || 0, 0, 500),
            scrollStart: dropdownValue(settings.categoryAxis.scrollStart, SCROLL_STARTS.start),
            title: null,
        },
        valueAxis: {
            show: settings.valueAxis.show.value ?? true,
            font: valueFont,
            switchPosition: settings.valueAxis.switchPosition.value ?? false,
            invert: settings.valueAxis.invertRange.value ?? false,
            title: null,
            tickCount: tickCountOf(settings.valueAxis.tickCount.value),
            unitPosition: dropdownValue(settings.valueAxis.unitPosition, "valueAxisTop") === "plotTopRight" ? "plotTopRight" : "valueAxisTop",
            // 文字サイズ・カラーが空なら値（目盛り）と同じ（1.15 までは目盛りの文字のまま描いていた）
            unitFont: {
                ...valueFont,
                size: settings.valueAxis.unitFontSize.value == null ? valueFont.size : clampFontSize(Number(settings.valueAxis.unitFontSize.value), valueFont.size),
                color: ink(colorOf(settings.valueAxis.unitColor) || valueFont.color),
            },
        },
        gridlines: {
            show: settings.gridlines.horizontalShow.value ?? true,
            color: ink(colorOf(settings.gridlines.horizontalColor) || "#E1DFDD"),
            opacity: hc ? 0.5 : 1 - clamp(Number(settings.gridlines.horizontalTransparency.value) || 0, 0, 100) / 100,
            width: gridWidth,
            dash: gridDashOf(gridStyle, gridWidth, settings.gridlines.horizontalScaleWithWidth.value ?? false, gridCustom),
            // 点線（細かい点）は丸い端。カスタムはダッシュ キャップ
            // 点線は「幅で拡大縮小」でも丸い端の点にする（カスタムはダッシュ キャップ）
            cap: gridStyle === CUSTOM_LINE_STYLE || gridStyle === LINE_STYLES.dotted ? lineCapOf(gridStyle, gridCustom) : undefined,
        },
        plotArea: hc ? null : plotAreaFillOf(settings.plotArea),
        legend: {
            show: settings.legend.show.value ?? true,
            position: legendPlacementValue(settings.legend.position.value?.value),
            rows: legendRowsOf(settings.legend.rows.value?.value),
            font: fontOf(settings.legend.font, ink(colorOf(settings.legend.labelColor) || "#605E5C")),
            title: "",
        },
        columns: {
            categorySpacing: clamp(Number(settings.columns.categorySpacing.value ?? 20), 0, 50),
            outerPadding: typeof outerPadding === "number" && Number.isFinite(outerPadding) ? clamp(outerPadding, 0, 100) : null,
            // 角丸の半径は 0〜30 px
            cornerRadius: clamp(finiteOr(settings.columns.cornerRadius.value, 0), 0, 30),
        },
        subtotalStyle,
        subtotalOpacity:
            hc || subtotalStyle !== SUBTOTAL_STYLES.fill
                ? 1
                : 1 - clamp(finiteOr(settings.columns.subtotalTransparency.value, DEFAULT_SUBTOTAL_TRANSPARENCY), 0, 100) / 100,
        background: hc?.background ?? palette.background?.value ?? "#FFFFFF",
        highContrast: hc,
    };
}

const NO_FORMAT: DataDrivenFormat = {
    events: [],
    leftEvent: "",
    rightEvent: "",
    hasOrigin: false,
    hasTarget: false,
    seriesTargets: [],
    horizontal: false,
    subtotalDiff: false,
    hasStart: false,
};

function emptyOf(style: ViewStyle, message: string, noData = false, placed: Pick<DataDrivenFormat, "hasOrigin" | "hasTarget"> = NO_FORMAT): ViewModel {
    return {
        isEmpty: true,
        message,
        noData,
        notice: "",
        shape: null,
        bars: [],
        events: [],
        leftEvent: "",
        rightEvent: "",
        axis: { min: 0, max: 1, ticks: [], cut: "none", autoEnds: { min: true, max: true } },
        unitBadge: "",
        drillPath: "",
        copyButton: false,
        legend: [],
        target: null,
        constantLine: null,
        hasHighlights: false,
        truncated: false,
        seriesTruncated: false,
        format: { ...NO_FORMAT, hasOrigin: placed.hasOrigin, hasTarget: placed.hasTarget, horizontal: style.orientation === ORIENTATIONS.horizontal },
        style,
    };
}

interface Colors {
    increase: string;
    decrease: string;
    total: string;
    /** 左端の合計（起点）。書式で決めなければ total と同じ */
    start: string;
    others: string;
}

/** 比べる形の小計の色：差が 0 以上なら増加の色、マイナスなら減少の色（0 は増加に寄せる） */
export const subtotalColorOf = (delta: number, colors: { increase: string; decrease: string }): string =>
    delta >= 0 ? colors.increase : colors.decrease;

/** 色。書式で指定していなければテーマの色にし、書式ペインにもその色を出す */
function resolveColors(settings: VisualFormattingSettingsModel, host: IVisualHost): Colors {
    const palette = host.colorPalette as ISandboxExtendedColorPalette;
    const card = settings.columns;
    // Desktop の colorPalette は呼んだ順にテーマのデータの色を割り当てる。合計を先に呼び、1 色目にする
    const themeTotal = palette.getColor("total").value;
    const themeIncrease = palette.positive?.value ?? palette.getColor("increase").value;
    const themeDecrease = palette.negative?.value ?? palette.getColor("decrease").value;
    const themeOthers = palette.foregroundNeutralSecondary?.value ?? palette.getColor("others").value;
    const pick = (slice: typeof card.totalFill, theme: string): string => {
        const chosen = colorOf(slice);
        if (chosen) return chosen;
        slice.value = { value: theme };
        return theme;
    };
    const total = pick(card.totalFill, themeTotal);
    return {
        total,
        // 空なら合計の色（テーマの色ではなく、書式で選んだ合計の色にも付いていく）
        start: pick(card.startFill, total),
        increase: pick(card.increaseFill, themeIncrease),
        decrease: pick(card.decreaseFill, themeDecrease),
        others: pick(card.othersFill, themeOthers),
    };
}

function withSign(text: string, value: number, plus: boolean): string {
    return plus && value > 0 && !text.startsWith("+") ? `+${text}` : text;
}

function percentText(rate: number, signed: boolean): string {
    const text = `${(rate * 100).toFixed(1)}%`;
    return signed && rate > 0 ? `+${text}` : text;
}

/** 並べ替え。同じ値のときは元の順（安定） */
function sortEntries<T extends { delta: number }>(entries: T[], order: string): T[] {
    if (order === ORDERS.data) return entries;
    const key = order === ORDERS.absDelta ? (e: T) => Math.abs(e.delta) : (e: T) => e.delta;
    return entries
        .map((entry, index) => ({ entry, index }))
        .sort((a, b) => key(b.entry) - key(a.entry) || a.index - b.index)
        .map(({ entry }) => entry);
}

/**
 * 「その他」にまとめる。増減の絶対値の大きい keep 個を残す（残したものの並びはそのまま）。
 * まとめるのが 1 つだけなら、その項目をそのまま出す（棒の数は同じで、名前が分かるほうがよい）
 */
function splitOthers<T extends { delta: number }>(entries: T[], keep: number): { kept: T[]; merged: T[] } {
    if (entries.length - keep < 2) return { kept: entries, merged: [] };
    const ranked = entries
        .map((entry, index) => ({ entry, index }))
        .sort((a, b) => Math.abs(b.entry.delta) - Math.abs(a.entry.delta) || a.index - b.index);
    const keepSet = new Set(ranked.slice(0, keep).map(({ entry }) => entry));
    return {
        kept: entries.filter((entry) => keepSet.has(entry)),
        merged: entries.filter((entry) => !keepSet.has(entry)),
    };
}

/** 棒の区画が描く範囲（系列で積むと、正と負の区画で上下に広がる） */
export function extentOf(bar: Bar): [number, number] {
    const ends = bar.segments.flatMap((s) => [s.from, s.to]);
    return ends.length ? [minOf(ends), maxOf(ends)] : [Math.min(bar.from, bar.to), Math.max(bar.from, bar.to)];
}

export interface AxisOptions {
    /** 0 から描く（最小値を入れたときは最小値が優先） */
    startAtZero: boolean;
    /** 書式の最小値・最大値。空なら null（自動） */
    start: number | null;
    end: number | null;
    /** 範囲を丸める（自動の側だけを切りのよい値にする） */
    round: boolean;
}

/**
 * 軸の範囲。0 から描かないときは、増減が見やすいように合計の棒を切る。
 * 累計が 0 をまたぐときや、形 2 のように 0 から積むときは 0 が範囲に入るので切らない。
 * 書式の最小値・最大値は、切る・0 から描くより優先する（入れた値のまま。丸めない）。
 * 最小値が 0 より大きい（最大値が 0 より小さい）と、合計の棒の根元が軸の外になるので「切った」ことになる。
 * 丸めるときは、目盛りの本数の目安 TICK_COUNT で丸めておき、描く範囲の長さが決まったら、その長さで決まる本数で丸め直す（roundedWith）
 */
export function axisOf(bars: Bar[], options: AxisOptions, formatTick: (v: number) => string, extra: number[] = []): AxisInfo {
    const { startAtZero, start, end, round } = options;
    const points: number[] = [...extra];
    for (const bar of bars) {
        if (bar.kind === BAR_KINDS.total) points.push(bar.to);
        else points.push(...extentOf(bar));
    }
    if ((startAtZero && start === null) || !points.length) points.push(0);
    const low = minOf(points);
    const high = maxOf(points);
    let lo = low;
    let hi = high;
    if (!startAtZero) {
        const span = hi - lo || Math.abs(hi) * 0.1 || 1;
        lo -= span * CUT_PAD_BELOW;
        hi += span * CUT_PAD_ABOVE;
        // 余白のせいで 0 をまたがない（0 をまたぐのはデータがまたぐときだけ）
        if (low >= 0 && lo < 0) lo = 0;
        if (high <= 0 && hi > 0) hi = 0;
    }
    if (start !== null) lo = start;
    if (end !== null) hi = end;
    if (lo >= hi) hi = lo + (Math.abs(lo) * 0.1 || 1);
    const roundedWith = (count: number): AxisInfo => {
        let min = lo;
        let max = hi;
        if (round) {
            const [niceMin, niceMax] = niceDomain(lo, hi, count);
            if (start === null) min = niceMin;
            if (end === null) max = niceMax;
        }
        // 切ったかは丸めた範囲で決める（丸めて 0 に届けば切らない）
        const cut = min > 0 ? "bottom" : max < 0 ? "top" : "none";
        return {
            min,
            max,
            ticks: scaleLinear()
                .domain([min, max])
                .ticks(TICK_COUNT)
                .map((value) => ({ value, label: formatTick(value) })),
            ticksFor: (ticks: number) =>
                ticksUpTo([min, max], ticks, (values) => values.map(formatTick)).map((value) => ({ value, label: formatTick(value) })),
            cut,
            autoEnds: { min: start === null, max: end === null },
            roundedWith,
            ...(round ? { roundCount: count } : {}),
        };
    };
    return roundedWith(TICK_COUNT);
}

/** 系列 1 つぶんの増減。値の枠 before → after（形 2・3 は before が null） */
interface Part {
    series: number;
    delta: number;
    /** ハイライトの該当分の増減。該当しなければ null */
    highlight: number | null;
}

/** 届いた行の数。カテゴリが無ければ値の列の長さ */
function rowCountOf(dataView: DataView | undefined): number {
    const categorical = dataView?.categorical;
    if (categorical?.categories?.length) return categorical.categories[0].values?.length ?? 0;
    return Math.max(0, maxOf((categorical?.values ?? []).map((column) => column.values?.length ?? 0)));
}

const sumOf = (values: Array<number | null>): number | null =>
    values.reduce<number | null>((sum, v) => (v === null ? sum : (sum ?? 0) + v), null);

/** colorOrder は、更新をまたいで系列の色を保つための記録 */
export function transform(
    dataView: DataView | undefined,
    host: IVisualHost,
    settings: VisualFormattingSettingsModel,
    colorOrder = new ColorOrder()
): ViewModel {
    const style = styleOf(settings, host);
    // 値のフィールドは入っているのに行が無い（絞り込みで 0 件など）なら、作り手向けの案内は出さずに何も描かない。
    // 比較の列・起点の有無によらない（比較の列の値の枠は行に出たイベントから作るので、0 件ではどの形も描けない）
    const placedColumns = dataView?.metadata?.columns ?? [];
    const valuePlaced = placedColumns.some((column) => column.roles?.value);
    // 0 件でも、起点・目標の役割にフィールドが入っていれば書式ペインの「起点の扱い」と目標のカードは出したままにする
    const placed = {
        hasOrigin: placedColumns.some((column) => column.roles?.origin),
        hasTarget: placedColumns.some((column) => column.roles?.target),
    };
    if (valuePlaced && rowCountOf(dataView) === 0) return emptyOf(style, "", true, placed);
    const parsed: Parsed = parse(dataView, host, LANDING_MESSAGE);
    if (parsed.error) return emptyOf(style, parsed.error);

    const { sources, series, items, sections, hasSeries, hasHighlights } = parsed;
    // 値の枠が 1 つも無ければ（列の情報が欠けて上で 0 件と見分けられなかったときも）、0 件と同じく何も描かない
    if (!sources.length) return emptyOf(style, "", true, placed);
    const origin = parsed.origin;
    const shape: Shape = sources.length >= 2 ? SHAPES.compare : origin ? SHAPES.origin : SHAPES.merge;
    if (shape === SHAPES.compare && origin) {
        return emptyOf(
            style,
            "「起点」は、値が 1 つで「比較」を使わないときに入れます。比べる形（「比較」、または 2 つ以上の値）では「起点」を外してください。"
        );
    }

    // --- 左端・右端のイベント（形 1） -------------------------------------------------
    const eventNames = shape === SHAPES.compare ? sources.map((s) => s.name) : [];
    const layoutObject = dataView?.metadata?.objects?.layout as DataViewObject | undefined;
    // 保存値は populate の時点では選択肢に無く、スライスには入らない。生の objects から読む。
    // イベント名が数字の形（年度・コード）だと、Desktop は数で保存して数で届ける（"0410" は 410 になる）ので、数でも探す
    // 無ければ 1.15.8 までの名前（列の書式をそのまま当てた字）でも探す（その版で保存した値を読む）
    const legacyEventNames = shape === SHAPES.compare ? sources.map((s) => s.legacyName ?? s.name) : [];
    const savedIndex = (property: "leftEvent" | "rightEvent"): number => {
        const index = savedChoiceIndex(layoutObject?.[property], eventNames);
        return index >= 0 ? index : savedChoiceIndex(layoutObject?.[property], legacyEventNames);
    };
    const leftIndex = shape === SHAPES.compare && savedIndex("leftEvent") >= 0 ? savedIndex("leftEvent") : 0;
    const rightIndex =
        shape === SHAPES.compare ? (savedIndex("rightEvent") >= 0 ? savedIndex("rightEvent") : sources.length - 1) : 0;

    // --- 色 --------------------------------------------------------------------------------
    const colors = resolveColors(settings, host);
    // テーマの色は、個別の指定がある値でも必ず取得する。Desktop の colorPalette は呼んだ順に色を割り当てるので、
    // 取得しないと後ろの値の色が 1 つ前にずれる（標準では、ある値の色を変更しても他の値の色は変わらない）。
    // ほかのビジュアルやスライサーで絞り込まれても残った値の色を変えないよう、いま無い値の分も先に取得する
    const themeColors = hasSeries
        ? colorOrder.assign(host.colorPalette, dataView?.categorical?.values?.source?.queryName, series.map((s) => s.name))
        : null;
    const seriesColors = series.map((s) => {
        if (!hasSeries) return "";
        // 保存先は「列」カードの fill（凡例の値ごとの selector 付き）
        const saved = (s.group.objects?.columns?.fill as powerbi.Fill | undefined)?.solid?.color;
        return saved ? String(saved) : themeColors!.get(s.name)!;
    });

    // --- 設定 --------------------------------------------------------------------------------
    const order = dropdownValue(settings.layout.order, ORDERS.data);
    const connectMode = dropdownValue(settings.layout.connectMode, CONNECT_MODES.ends);
    const originMode = dropdownValue(settings.layout.originMode, ORIGIN_MODES.first);
    const othersOn = settings.others.show.value ?? false;
    const hideZero = settings.layout.hideZero.value ?? false;
    const othersKeep = Math.max(1, Math.min(1000, Math.round(Number(settings.others.count.value) || 1)));
    const othersLabel = (settings.others.label.value ?? "").trim() || DEFAULT_OTHERS_LABEL;
    const totalShow = settings.layout.totalShow.value ?? true;
    const leftBreakdown = settings.layout.leftBreakdown.value ?? false;
    const totalLabel = (settings.layout.totalLabel.value ?? "").trim() || DEFAULT_TOTAL_LABEL;
    const rateType = dropdownValue(settings.dataLabels.rateType, RATE_TYPES.none);

    // --- 棒を組み立てる -----------------------------------------------------------------
    const bars: Bar[] = [];
    /** 率の分母（棒の添字ごと）。最後の合計は組み立てたあとで決まるので、あとで割る */
    const rateBase: Array<{ growth: number | null; contribution: number | null } | null> = [];

    const totalBar = (
        role: TotalRole,
        name: string,
        value: number,
        highlight: number | null,
        key: string,
        ids: ISelectionId[],
        tooltip: TooltipItem[]
    ) => {
        const fully = highlight !== null && Math.abs(highlight - value) <= Math.abs(value) * EPSILON + EPSILON;
        bars.push({
            key,
            kind: BAR_KINDS.total,
            totalRole: role,
            label: name,
            parentLabel: "",
            fullLabel: name,
            from: 0,
            to: value,
            value,
            labelText: "",
            rateText: "",
            color: colors.total,
            segments: [
                {
                    from: 0,
                    to: value,
                    color: colors.total,
                    series: null,
                    highlightTo: hasHighlights && highlight !== null && !fully ? highlight : null,
                    selectionIds: ids,
                },
            ],
            dimmed: hasHighlights && !fully,
            selectionIds: ids,
            tooltip,
        });
        rateBase.push(null);
    };

    /**
     * 増減の棒。系列があれば系列の順に積む。正の区画は累計から上へ、負の区画は下へ積む
     * （順に積むと、向きが変わったところで区画が重なって長さが読めなくなるため）。累計は正味の増減で進む
     */
    const deltaBar = (
        key: string,
        kind: BarKind,
        labels: { label: string; parentLabel: string; fullLabel: string },
        level: number,
        parts: Part[],
        idsOfSeries: (s: number) => ISelectionId[],
        ids: ISelectionId[],
        tooltip: TooltipItem[],
        base: { growth: number | null; contribution: number | null }
    ) => {
        const delta = parts.reduce((sum, p) => sum + p.delta, 0);
        const color =
            kind === BAR_KINDS.others ? colors.others : delta < 0 ? colors.decrease : colors.increase;
        let up = level;
        let down = level;
        const segments: Segment[] = [];
        let fully = true;
        for (const part of parts) {
            if (part.highlight === null || Math.abs(part.highlight - part.delta) > Math.abs(part.delta) * EPSILON + EPSILON) {
                fully = false;
            }
            if (part.delta === 0) continue;
            const from = part.delta > 0 ? up : down;
            const to = from + part.delta;
            if (part.delta > 0) up = to;
            else down = to;
            segments.push({
                from,
                to,
                color: hasSeries ? seriesColors[part.series] : color,
                series: hasSeries ? part.series : null,
                highlightTo: hasHighlights && part.highlight !== null ? from + part.highlight : null,
                selectionIds: hasSeries ? idsOfSeries(part.series) : ids,
            });
        }
        if (!segments.length) {
            segments.push({ from: level, to: level, color, series: null, highlightTo: null, selectionIds: ids });
        }
        // 全部が該当する棒は、薄くも重ねもしない
        const dimmed = hasHighlights && !fully;
        if (!dimmed) segments.forEach((segment) => (segment.highlightTo = null));
        bars.push({
            key,
            kind,
            totalRole: null,
            ...labels,
            from: level,
            to: level + delta,
            value: delta,
            labelText: "",
            rateText: "",
            color,
            segments,
            dimmed,
            selectionIds: ids,
            tooltip,
        });
        rateBase.push(base);
        return level + delta;
    };

    /**
     * 上の階層のうち、どの項目でも同じレベルは棒ごとに出さない。ドリルダウンすると親のレベルも届くが
     * （事業A → 製品A1 に入ると、どの棒も「事業A / 製品A1」）、全部同じ親を棒ごとに繰り返しても読めない。
     * 「すべて展開」で親が混ざるレベルから下は出す。読み上げ・ツールヒントの名前（fullLabel）は上から全部
     */
    const commonDepth = (() => {
        const withLevels = items.filter((item) => item.levels.length > 1);
        if (!withLevels.length) return 0;
        const maxDepth = minOf(withLevels.map((item) => item.levels.length - 1));
        let depth = 0;
        while (depth < maxDepth && withLevels.every((item) => item.levels[depth] === withLevels[0].levels[depth])) depth++;
        return depth;
    })();
    /**
     * ドリルダウンした位置。どの項目でも同じ上の階層の値を「＞」でつなぐ（事業A に入り、製品A1 に入ると「事業A ＞ 製品A1」）。
     * ドリルしていない（上の階層が届かない）・「すべて展開」で親が混ざるときは空。
     * ドリルと、絞り込みで親が 1 つに決まった「すべて展開」は区別しない（どちらも、表示している項目がその親の下にあることは正しい）
     */
    const drillPath =
        commonDepth > 0 ? (items.find((item) => item.levels.length > 1)?.levels.slice(0, commonDepth).join(DRILL_PATH_SEPARATOR) ?? "") : "";
    const itemLabels = (item: ParsedItem) => {
        if (!item.levels.length) {
            const name = shape === SHAPES.compare ? DIFF_TEXT : sources[0].name;
            return { label: name, parentLabel: "", fullLabel: name };
        }
        return {
            label: item.levels[item.levels.length - 1],
            parentLabel: item.levels.slice(commonDepth, -1).join(LEVEL_SEPARATOR),
            fullLabel: item.levels.join(LEVEL_SEPARATOR),
        };
    };

    /** 値の枠 k の合計（全項目・全系列） */
    const totalOf = (k: number) => items.reduce((sum, item) => sum + (sumOf(item.values[k]) ?? 0), 0);
    const highlightTotalOf = (k: number) =>
        hasHighlights ? items.reduce<number | null>((sum, item) => {
            const h = sumOf(item.highlights[k]);
            return h === null ? sum : (sum ?? 0) + h;
        }, null) : null;

    /**
     * 増減の棒を区切りごとに並べ、区切りの最後に小計の棒を立てる。
     * from / to は値の枠の添字。形 2・3 では from が null（項目の値そのものが増減）。
     * level はそこまでの累計、hLevel はハイライトの累計
     */
    const runSegment = (
        from: number | null,
        to: number,
        start: { level: number; hLevel: number | null; contributionBase: number | null },
        segmentKey: string,
        withSubtotals = true
    ): { level: number; hLevel: number | null } => {
        let level = start.level;
        let hLevel = start.hLevel;
        // 比べる形の小計は、この区間の左端の合計からその段階までの差にする（docs/waterfall.md の「小計」）。
        // 区間の始まりの高さと、そこからの左端・右端の値の積み上げを覚えておく
        const segmentStart = start.level;
        const hSegmentStart = start.hLevel;
        let beforeSum: number | null = null;
        let afterSum: number | null = null;
        const format: Formatter = sources[to].format;
        const partsOf = (item: ParsedItem): Part[] | null => {
            const after = item.values[to];
            const before = from === null ? null : item.values[from];
            const any = after.some((v) => v !== null) || (before?.some((v) => v !== null) ?? false);
            if (!any) return null;
            return series.map((_, s) => {
                const d = (after[s] ?? 0) - (before?.[s] ?? 0);
                const ha = item.highlights[to][s];
                const hb = from === null ? null : item.highlights[from][s];
                const highlight = ha === null && hb === null ? null : (ha ?? 0) - (hb ?? 0);
                return { series: s, delta: d, highlight };
            });
        };
        /** ツールヒント。形 1 は左端の値・右端の値・差、形 2・3 は値と累計。系列があれば系列ごとの増減 */
        const describe = (
            name: TooltipItem | null,
            before: number | null,
            after: number | null,
            parts: Part[],
            levelAfter: number
        ): TooltipItem[] => {
            const delta = parts.reduce((sum, p) => sum + p.delta, 0);
            return [
                ...(name ? [name] : []),
                ...(from === null
                    ? [
                          { displayName: sources[to].name, value: format(delta) },
                          { displayName: CUMULATIVE_TEXT, value: format(levelAfter) },
                      ]
                    : [
                          { displayName: sources[from].name, value: sources[from].format(before) },
                          { displayName: sources[to].name, value: format(after) },
                          { displayName: DIFF_TEXT, value: withSign(format(delta), delta, true) },
                      ]),
                ...(hasSeries
                    ? parts
                          .filter((p) => p.delta !== 0)
                          .map((p) => ({ displayName: series[p.series].name, value: withSign(format(p.delta), p.delta, true) }))
                    : []),
            ];
        };
        const advanceHighlight = (parts: Part[]) => {
            if (hLevel === null) return;
            hLevel += parts.reduce((sum, p) => sum + (p.highlight ?? 0), 0);
        };

        for (const section of sections) {
            const entries = section.items
                .map((item) => ({ item, parts: partsOf(item) }))
                .filter((entry): entry is { item: ParsedItem; parts: Part[] } => entry.parts !== null)
                .map((entry) => ({ ...entry, delta: entry.parts.reduce((sum, p) => sum + p.delta, 0) }));
            if (!entries.length) continue;
            if (from !== null) {
                const sectionBefore = sumOf(entries.map((e) => sumOf(e.item.values[from])));
                const sectionAfter = sumOf(entries.map((e) => sumOf(e.item.values[to])));
                if (sectionBefore !== null) beforeSum = (beforeSum ?? 0) + sectionBefore;
                if (sectionAfter !== null) afterSum = (afterSum ?? 0) + sectionAfter;
            }
            // 0 の項目を隠すときは、棒にしない（左端・右端の合計には上で入れてある）。凡例で積んで打ち消し合う項目は残す
            const shown = hideZero ? entries.filter((e) => e.parts.some((p) => p.delta !== 0)) : entries;
            const sorted = sortEntries(shown, order);
            const { kept, merged } = othersOn ? splitOthers(sorted, othersKeep) : { kept: sorted, merged: [] };

            for (const { item, parts } of kept) {
                const labels = itemLabels(item);
                const before = from === null ? null : sumOf(item.values[from]);
                const after = sumOf(item.values[to]);
                const delta = parts.reduce((sum, p) => sum + p.delta, 0);
                level = deltaBar(
                    `${segmentKey}|${item.key}`,
                    delta < 0 ? BAR_KINDS.decrease : BAR_KINDS.increase,
                    labels,
                    level,
                    parts,
                    (s) => parsed.idsOf(item.rows, s),
                    parsed.idsOf(item.rows),
                    [
                        ...describe(
                            parsed.hierarchyName ? { displayName: parsed.hierarchyName, value: labels.fullLabel } : null,
                            before,
                            after,
                            parts,
                            level + delta
                        ),
                        // 足したフィールドは、右端（形 2・3 は値）の行で評価されたもの
                        ...parsed.tooltipItemsOf(item.sourceRows[to]),
                    ],
                    { growth: before, contribution: start.contributionBase }
                );
                advanceHighlight(parts);
            }

            if (merged.length) {
                const parts: Part[] = series.map((_, s) => {
                    const ofSeries = merged.map((e) => e.parts[s]);
                    const highlights = ofSeries.map((p) => p.highlight);
                    return {
                        series: s,
                        delta: ofSeries.reduce((sum, p) => sum + p.delta, 0),
                        highlight: highlights.every((h) => h === null) ? null : highlights.reduce<number>((sum, h) => sum + (h ?? 0), 0),
                    };
                });
                const rows = merged.flatMap((e) => e.item.rows);
                const before = from === null ? null : sumOf(merged.map((e) => sumOf(e.item.values[from])));
                const after = sumOf(merged.map((e) => sumOf(e.item.values[to])));
                const delta = parts.reduce((sum, p) => sum + p.delta, 0);
                level = deltaBar(
                    `${segmentKey}|${section.key}|others`,
                    BAR_KINDS.others,
                    { label: othersLabel, parentLabel: "", fullLabel: othersLabel },
                    level,
                    parts,
                    (s) => parsed.idsOf(rows, s),
                    parsed.idsOf(rows),
                    describe({ displayName: othersLabel, value: `${merged.length} 項目` }, before, after, parts, level + delta),
                    { growth: before, contribution: start.contributionBase }
                );
                advanceHighlight(parts);
            }

            if (!withSubtotals) continue;
            if (section.name !== null && from === null) {
                // 合流する形・起点から積む形の小計は、そこまでの累計（軸から立つ棒）
                totalBar("subtotal", section.name, level, hLevel, `${segmentKey}|${section.key}|subtotal`, [], [
                    { displayName: section.name, value: format(level) },
                ]);
            } else if (section.name !== null && from !== null) {
                // 比べる形の小計は、この区間の左端の合計からその段階までの差（浮いた棒）。
                // 区切りの中だけの差にすると、名前（営業利益の差）と中身（販管費の差）がずれる（docs/waterfall.md の「小計」）。
                // 左端・右端の値も、この区間の始まりからその段階までを積み上げた値（営業利益そのものの計画と実績）
                // 名前は段階の名前そのもの（「営業利益」）。この形ではあいだの棒もすべて差なので、小計だけ「の差」を付けない
                // （ユーザー、2026-09-20「～の差って入れるのやめない？」）。差であることは符号付きのラベルで分かる
                const name = section.name;
                const delta = level - segmentStart;
                const before = beforeSum;
                const after = afterSum;
                const hDelta = hLevel === null || hSegmentStart === null ? null : hLevel - hSegmentStart;
                const fully = hDelta !== null && Math.abs(hDelta - delta) <= Math.abs(delta) * EPSILON + EPSILON;
                const ids = parsed.idsOf(entries.flatMap((e) => e.item.rows));
                bars.push({
                    key: `${segmentKey}|${section.key}|subtotal`,
                    kind: BAR_KINDS.subtotal,
                    totalRole: "subtotal",
                    label: name,
                    parentLabel: "",
                    fullLabel: name,
                    from: segmentStart,
                    to: level,
                    value: delta,
                    labelText: "",
                    rateText: "",
                    color: subtotalColorOf(delta, colors),
                    segments: [
                        {
                            from: segmentStart,
                            to: level,
                            color: subtotalColorOf(delta, colors),
                            series: null,
                            highlightTo: hasHighlights && hDelta !== null && !fully ? segmentStart + hDelta : null,
                            selectionIds: ids,
                        },
                    ],
                    dimmed: hasHighlights && !fully,
                    selectionIds: ids,
                    // 左端・右端・差の 3 つ（増減の棒と同じ並び）
                    tooltip: [
                        { displayName: sources[from].name, value: sources[from].format(before) },
                        { displayName: sources[to].name, value: format(after) },
                        { displayName: DIFF_TEXT, value: withSign(format(delta), delta, true) },
                    ],
                });
                rateBase.push({ growth: before, contribution: start.contributionBase });
            }
        }
        return { level, hLevel };
    };

    const eventTotal = (index: number, key: string) => {
        const source = sources[index];
        const total = totalOf(index);
        totalBar("event", source.name, total, highlightTotalOf(index), key, source.selectionIds, [
            { displayName: source.name, value: source.format(total) },
        ]);
    };

    let finalLevel = 0;
    if (shape === SHAPES.compare) {
        // 両端だけなら [左, 右]、すべてなら左から右までのイベントを順に（右が左より前なら逆向きにたどる）
        const step = rightIndex >= leftIndex ? 1 : -1;
        const sequence =
            connectMode === CONNECT_MODES.all
                ? Array.from({ length: Math.abs(rightIndex - leftIndex) + 1 }, (_, k) => leftIndex + k * step)
                : [leftIndex, rightIndex];
        if (leftBreakdown) {
            // 左端の内訳を積む：左端の値を項目ごとに 0 から積み上げてから、左端の合計の棒を立てる（売上の科目 → 売上）。
            // 内訳の中には小計を挟まない（小計の名前は差の側の段階の名前なので、内訳に立てると意味がずれる）
            runSegment(null, sequence[0], { level: 0, hLevel: hasHighlights ? 0 : null, contributionBase: null }, "breakdown", false);
        }
        eventTotal(sequence[0], "event0");
        let state = { level: totalOf(sequence[0]), hLevel: highlightTotalOf(sequence[0]) };
        for (let k = 1; k < sequence.length; k++) {
            state = runSegment(
                sequence[k - 1],
                sequence[k],
                { ...state, contributionBase: totalOf(sequence[k - 1]) },
                `seg${k}`
            );
            eventTotal(sequence[k], `event${k}`);
        }
        finalLevel = totalOf(sequence[sequence.length - 1]);
    } else {
        let state: { level: number; hLevel: number | null } = { level: 0, hLevel: hasHighlights ? 0 : null };
        let contributionBase: number | null = null;
        if (shape === SHAPES.origin) {
            // 起点は項目ごとに届く。最初の項目の値か、項目の合計（書式で選ぶ）
            const pick = (values: Array<number | null>) =>
                originMode === ORIGIN_MODES.sum ? (sumOf(values) ?? 0) : (values.find((v) => v !== null) ?? 0);
            const value = pick(origin!.perItem);
            const highlight = hasHighlights ? pick(origin!.perItemHighlight) : null;
            totalBar("origin", origin!.name, value, highlight, "origin", [], [{ displayName: origin!.name, value: origin!.format(value) }]);
            state = { level: value, hLevel: highlight };
            contributionBase = value;
        }
        state = runSegment(null, 0, { ...state, contributionBase }, "seg1");
        finalLevel = state.level;
        if (totalShow) {
            totalBar("final", totalLabel, state.level, state.hLevel, "final", [], [
                { displayName: totalLabel, value: sources[0].format(state.level) },
            ]);
        }
    }

    // --- 起点の色：左端の合計（比べる形の左端のイベント、期首などの起点）だけ -------------------------------
    // 左端が増減の棒（計画と実績の差だけを並べる形など）なら、起点は無い
    // 左端の内訳を積むときは、内訳のあとに立つ左端の合計を起点の色にする
    const first = bars.find((bar) => bar.key === "event0") ?? bars[0];
    const startBar = first && first.kind === BAR_KINDS.total && (first.totalRole === "event" || first.totalRole === "origin") ? first : null;
    if (startBar) {
        startBar.color = colors.start;
        for (const segment of startBar.segments) segment.color = colors.start;
    }

    // --- 率 -------------------------------------------------------------------------------
    if (rateType !== RATE_TYPES.none) {
        bars.forEach((bar, i) => {
            const base = rateBase[i];
            if (!base) return;
            let rate: number | null = null;
            // 分母は絶対値で割る。費用（マイナス）が減ったときも、差の向き（利益への効き目）のまま率を出す
            if (rateType === RATE_TYPES.growth && shape === SHAPES.compare && base.growth) rate = bar.value / Math.abs(base.growth);
            if (rateType === RATE_TYPES.contribution && base.contribution) rate = bar.value / Math.abs(base.contribution);
            if (rateType === RATE_TYPES.share && shape === SHAPES.merge && finalLevel) rate = bar.value / Math.abs(finalLevel);
            if (rate === null) return;
            bar.rateText = percentText(rate, rateType !== RATE_TYPES.share);
            bar.tooltip.push({ displayName: RATE_NAMES[rateType], value: bar.rateText });
        });
    }

    // --- 単位・ラベル・軸 ---------------------------------------------------------------
    const axisSettings = settings.valueAxis;
    const notation = dropdownValue(axisSettings.unitNotation, "japanese");
    const axisPrecision = dropdownValue(axisSettings.precision, "auto");
    const labelPrecision = dropdownValue(settings.dataLabels.precision, "auto");
    // 自動の表示単位は増減の大きさで決める。両端（合計）で決めると、差が 0.19 億のように潰れる
    const maxAbs = (kind: (bar: Bar) => boolean) =>
        bars.filter(kind).reduce((m, bar) => Math.max(m, Math.abs(bar.value)), 0);
    const deltaMax = maxAbs((bar) => bar.kind !== BAR_KINDS.total);
    const unitBase = deltaMax || maxAbs((bar) => bar.kind === BAR_KINDS.total);
    // 値の書式が %（構成比・率）なら、表示単位で割らず、単位ラベルも付けずに % で出す（‰ の書式なら 1000 倍して ‰）。
    // 字で書いた %（0.0"%"。値がすでに % の数）は 100 倍せずに %（Power BI の書式と同じ）。名前の付いた Percent は 0.00% と読む
    const valueRate = sameRateOf(parsed.sources.map((source) => numberFormatOf(source.formatString)));
    // 値の書式の「正;負;0」の節（#,0;(#,0);-）。値のフィールドの節の書き方がすべて同じときだけ当てる（率と同じ考え方）
    const valueSections = sameSectionSignOf(parsed.sources.map((source) => numberFormatOf(source.formatString)));
    // 自前で書く数（目盛り・データ ラベル・目標・定数線）の桁区切り（1,000）は、標準と同じく値の書式に従う（#,0 なら付け、0・0.00・書式なしなら
    // 付けない）。値のフィールドのどれかの書式に桁区切りがあれば付ける（率・節と同じ列で決める）
    const valueGrouping = someGroupingOf(parsed.sources.map((source) => numberFormatOf(source.formatString)));
    const percentValue = valueRate !== null;
    const valuePercentDigits = valueRate?.digits ?? 0;
    const valueScale = valueRate?.scale ?? 100;
    const unit = percentValue
        ? resolveUnit("0", 0, notation, axisPrecision)
        : resolveUnit(dropdownValue(axisSettings.unitType, "auto"), unitBase, notation, axisPrecision);
    // データ ラベルの表示単位。「Y 軸と同じ」でなければラベル自身の単位で出し、単位の語を付ける
    const labelUnitKey = dropdownValue(settings.dataLabels.unitType, "auto");
    const labelUnit = labelUnitKey === "auto" || percentValue ? null : resolveUnit(labelUnitKey, unitBase, notation, labelPrecision);
    // マイナスと 0 の書き方（▲・±0 など）。合計には + を付けない。
    // 「負の値の書き方」「0 の書き方」「+ を付ける」をレポートに保存していなければ、値の書式の節に従う（+ は正の節に + があれば付け、
    // 無ければ書式ペインの既定のオン）。保存してあればペイン
    const savedLabels = dataView?.metadata?.objects?.dataLabels;
    const signStyle: SignStyle = {
        ...SIGN_STYLE_DEFAULTS,
        ...withSectionSign(
            {
                negative: dropdownValue(settings.dataLabels.negativeStyle, NEGATIVE_STYLES.minus),
                zero: dropdownValue(settings.dataLabels.zeroStyle, ZERO_STYLES.zero),
                negativeZero: settings.dataLabels.negativeZero.value ?? true,
                plus: settings.dataLabels.plusSign.value ?? true,
            },
            valueSections,
            savedLabels
        ),
    };
    // 目標の線・定数線の値にも使う（+ は付けない）。grouping は桁区切り（起点の棒と目標は、その列の書式。ツールヒントと同じ列）
    const labelOf = (v: number, plus = false, precision = labelPrecision, grouping = valueGrouping) =>
        percentValue
            ? formatPercent(v, precision, valuePercentDigits, { ...signStyle, plus }, valueRate!, grouping)
            : labelUnit
            ? formatSigned(v, labelUnit.divisor, precision, { ...signStyle, plus }, labelUnit.unitWord, grouping)
            : formatSigned(v, unit.divisor, precision, { ...signStyle, plus }, "", grouping);
    /** 自分の列を持つ数（起点・目標）の桁区切り */
    const ownGroupingOf = (measure: { formatString: string } | null | undefined) =>
        measure ? groupingOf(numberFormatOf(measure.formatString)) : valueGrouping;
    // 増減・小計の値の文字を符号で塗る（見える符号で決める。▲0 はマイナス、±0 は塗らない）
    const toneMode = dropdownValue(settings.dataLabels.toneMode, TONE_MODES.none);
    // 書式ペインで決めていなければ、テーマの良い・悪いの色を字に使える濃さにして使う
    const themeTones = sentimentTextColors(host.colorPalette as ISandboxExtendedColorPalette);
    const toneColors = {
        good: ownToneColor(colorOf(settings.dataLabels.positiveColor), savedLabels?.positiveColor, DEFAULT_GOOD_COLOR) || themeTones.good,
        bad: ownToneColor(colorOf(settings.dataLabels.negativeColor), savedLabels?.negativeColor, DEFAULT_BAD_COLOR) || themeTones.bad,
    };
    const labelDivisor = labelUnit ? labelUnit.divisor : unit.divisor;
    for (const bar of bars) {
        const delta = bar.kind !== BAR_KINDS.total;
        bar.labelText = labelOf(bar.value, delta && signStyle.plus, labelPrecision, bar.totalRole === "origin" ? ownGroupingOf(origin) : valueGrouping);
        const tone = delta
            ? toneOf(
                  percentValue
                      ? shownSignOf(bar.value * valueScale, 1, labelPrecision === "auto" ? String(valuePercentDigits) : labelPrecision, signStyle)
                      : shownSignOf(bar.value, labelDivisor, labelPrecision, signStyle),
                  1,
                  toneMode
              )
            : null;
        bar.labelToneColor = tone ? toneColors[tone] : "";
    }

    const ink = (color: string) => style.highContrast?.foreground ?? color;

    // --- 目標 -------------------------------------------------------------------------------
    // 目標も項目ごとに届く。どの項目も同じ値ならその値、違えば項目の合計（項目に割り振った目標）
    let target: TargetLine | null = null;
    const targetValues = (parsed.target?.perItem ?? []).filter((v): v is number => v !== null);
    if (parsed.target && targetValues.length && (settings.target.show.value ?? true)) {
        const value = targetValues.every((v) => v === targetValues[0])
            ? targetValues[0]
            : targetValues.reduce((sum, v) => sum + v, 0);
        const width = clamp(Number(settings.target.width.value) || 1.5, 0.5, 10);
        target = {
            value,
            name: parsed.target.name,
            // 名前は凡例に出す。グラフの中の名前と値は既定で出さない（ユーザー決定。目標のラベルの位置に違和感があるため）
            label: (settings.target.labelShow.value ?? false) ? `${parsed.target.name} ${labelOf(value, false, labelPrecision, ownGroupingOf(parsed.target))}` : "",
            tooltip: [{ displayName: parsed.target.name, value: parsed.target.format(value) }],
            color: ink(colorOf(settings.target.color) || "#252423"),
            width,
            ...strokeOf(dropdownValue(settings.target.lineStyle, LINE_STYLES.dashed), width),
        };
    }

    // --- 定数線（固定の値。軸は広げない） ---------------------------------------------------
    let constantLine: ConstantLine | null = null;
    const constant = settings.constantLine;
    if (constant.show.value ?? false) {
        const value = Number(constant.value.value) || 0;
        const name = (constant.labelText.value ?? "").trim() || "定数線";
        const read = referenceLineStyleOf(constant.parts, true);
        // ハイコントラストでは線・ラベルを前景色にし、網掛けは薄く塗る（棒を隠さない）
        const lineStyle: ReferenceLineStyle = style.highContrast
            ? { ...read, color: style.highContrast.foreground, labelColor: style.highContrast.foreground, shadeColor: style.highContrast.foreground, transparency: 0, shadeTransparency: Math.max(read.shadeTransparency, 50) }
            : read;
        const precision = dropdownValue(constant.labelPrecision, "auto");
        const valueText = labelOf(value, false, precision === "auto" ? labelPrecision : precision);
        const svg = referenceLineSvgStyle(lineStyle);
        constantLine = {
            value,
            name,
            // 定数線は標準と同じくグラフの中にスタイルで選んだ中身を出す（凡例には入れない）
            label: lineStyle.labelShow ? referenceLabelOf(dropdownValue(constant.labelStyle, REFERENCE_LABEL_TEXTS.value), name, valueText) : "",
            tooltip: [],
            color: lineStyle.color,
            width: lineStyle.width,
            dash: svg.strokeDasharray ?? null,
            cap: svg.strokeLinecap,
            style: lineStyle,
            shadeRegion: dropdownValue(constant.shadeRegion, VALUE_SHADE_REGIONS.below) === VALUE_SHADE_REGIONS.above ? "above" : "below",
        };
    }

    const axis = axisOf(
        bars,
        {
            startAtZero: axisSettings.startAtZero.value ?? false,
            start: boundOf(axisSettings.start.value),
            end: boundOf(axisSettings.end.value),
            round: axisSettings.roundRange.value ?? true,
        },
        // % の目盛りは、桁が自動なら値の大きさで決める（5% 以上なら整数。40% のように出す）。
        // 値の書式に「正;負;0」の節があれば、標準と同じく目盛りにも当てる（書式ペインの符号の書き方は使わない）
        (v) => {
            if (percentValue) {
                const digits = axisPrecision === "auto" ? String(unitBase * valueScale >= 5 ? 0 : 1) : axisPrecision;
                return valueSections
                    ? formatSectionTick(v, formatValue(Math.abs(v) * valueRate!.scale, 1, digits, valueGrouping), valueSections, valueRate!.mark)
                    : formatPercent(v, axisPrecision, unitBase * valueScale >= 5 ? 0 : 1, undefined, valueRate!, valueGrouping);
            }
            return valueSections
                ? formatSectionTick(v, formatValue(Math.abs(v), unit.divisor, axisPrecision, valueGrouping), valueSections)
                : formatValue(v, unit.divisor, axisPrecision, valueGrouping);
        },
        target ? [target.value] : []
    );

    // --- 軸のタイトル -----------------------------------------------------------------------
    // 自動は、値の軸は値のフィールドの名前、項目の軸は見えているレベルの名前（ドリルした親のレベルは除く）
    // 表示単位を付けないときは、単位の追加文字だけ（上の単位のラベルも同じ）
    const unitWord = (axisSettings.unitIncludeDisplayUnit.value ?? true) ? unit.unitWord : "";
    const unitLabel = percentValue ? "" : `${unitWord}${(axisSettings.unitText.value ?? "").trim()}`;
    // 単位のみは括弧に入れる（上の単位のラベルと同じ書き方）。単位が無ければタイトルのまま
    const titleOf = (styleValue: string, text: string, unitText: string): string => {
        if (styleValue === TITLE_STYLES.showUnitOnly) return unitText ? `(${unitText})` : text;
        if (styleValue === TITLE_STYLES.showBoth) return unitText ? `${text} (${unitText})` : text;
        return text;
    };
    const valueTitleStyle = dropdownValue(axisSettings.titleStyle, TITLE_STYLES.showTitleOnly);
    // タイトルに単位を入れる（単位のみ・両方）ときは、上の単位のラベルを出さない（同じ単位を 2 か所に出さない）
    const unitInTitle =
        (axisSettings.titleShow.value ?? true) &&
        unitLabel !== "" &&
        (valueTitleStyle === TITLE_STYLES.showUnitOnly || valueTitleStyle === TITLE_STYLES.showBoth);
    if (axisSettings.titleShow.value ?? true) {
        const text = titleOf(
            valueTitleStyle,
            (axisSettings.titleText.value ?? "").trim() || parsed.valueName,
            unitLabel
        );
        style.valueAxis.title = text ? { text, font: fontOf(axisSettings.titleFont, ink(colorOf(axisSettings.titleColor) || "#252423")) } : null;
    }
    const categorySettings = settings.categoryAxis;
    if (categorySettings.titleShow.value ?? false) {
        // 項目の軸に単位は無い。「単位のみ」は今までどおりタイトルを出さない（値の軸の「単位が無ければタイトル」とは分ける）
        const categoryStyle = dropdownValue(categorySettings.titleStyle, TITLE_STYLES.showTitleOnly);
        const text =
            categoryStyle === TITLE_STYLES.showUnitOnly
                ? ""
                : titleOf(categoryStyle, (categorySettings.titleText.value ?? "").trim() || parsed.levelNames.slice(commonDepth).join(LEVEL_SEPARATOR), "");
        style.categoryAxis.title = text
            ? { text, font: fontOf(categorySettings.titleFont, ink(colorOf(categorySettings.titleColor) || "#252423")) }
            : null;
    }

    // --- 凡例 ---------------------------------------------------------------------------------
    // 標準と同じ「増加・減少・合計（・その他）」。棒にある種類だけ出す。小計は出さない。
    // 系列で積むときは、増減の棒は系列の色なので「系列 ＋ 合計」
    const present = (kind: BarKind) => bars.some((b) => b.kind === kind);
    const legend: LegendItem[] = [
        ...(hasSeries
            ? series.map((s, i): LegendItem => ({ name: s.name, color: seriesColors[i], selectionId: s.selectionId, kind: "series" }))
            : []),
        ...(!hasSeries && present(BAR_KINDS.increase)
            ? [{ name: LEGEND_NAMES.increase, color: colors.increase, selectionId: null, kind: BAR_KINDS.increase } as LegendItem]
            : []),
        ...(!hasSeries && present(BAR_KINDS.decrease)
            ? [{ name: LEGEND_NAMES.decrease, color: colors.decrease, selectionId: null, kind: BAR_KINDS.decrease } as LegendItem]
            : []),
        ...(present(BAR_KINDS.total)
            ? [
                  {
                      name: LEGEND_NAMES.total,
                      // 起点のほかに合計の棒が無ければ、起点の色（凡例と棒の色をそろえる）。起点の色は凡例に足さず、ラベルで伝える
                      color: bars.some((b) => b.kind === BAR_KINDS.total && b !== startBar) ? colors.total : colors.start,
                      selectionId: null,
                      kind: BAR_KINDS.total,
                  } as LegendItem,
              ]
            : []),
        ...(!hasSeries && present(BAR_KINDS.others)
            ? [{ name: othersLabel, color: colors.others, selectionId: null, kind: BAR_KINDS.others } as LegendItem]
            : []),
        // 目標の線は最後。印は線（グラフの線と同じ色・種類）、名前は目標のメジャーの表示名
        ...(target
            ? [
                  {
                      name: target.name,
                      color: target.color,
                      selectionId: null,
                      kind: "target",
                      line: {
                          width: Math.min(target.width, LEGEND_LINE_MAX),
                          ...strokeOf(dropdownValue(settings.target.lineStyle, LINE_STYLES.dashed), Math.min(target.width, LEGEND_LINE_MAX)),
                      },
                  } as LegendItem,
              ]
            : []),
    ];
    if (settings.legend.titleShow.value ?? true) {
        style.legend.title = (settings.legend.titleText.value ?? "").trim() || parsed.seriesName;
    }

    return {
        isEmpty: false,
        message: "",
        noData: false,
        notice: parsed.truncated ? TRUNCATED_NOTICE : "",
        shape,
        bars,
        events: eventNames,
        leftEvent: eventNames[leftIndex] ?? "",
        rightEvent: eventNames[rightIndex] ?? "",
        axis,
        unitBadge:
            (axisSettings.unitShow.value ?? true) && dropdownValue(axisSettings.unitPosition, "valueAxisTop") !== "none" && !unitInTitle && !percentValue
                ? unitBadgeOf(unitWord, axisSettings.unitText.value ?? "", dropdownValue(axisSettings.unitStyle, "parentheses"))
                : "",
        drillPath: (settings.layout.drillPathShow.value ?? true) ? drillPath : "",
        copyButton: settings.layout.copyButton.value ?? true,
        legend,
        target,
        constantLine,
        hasHighlights,
        truncated: parsed.truncated,
        seriesTruncated: parsed.seriesTruncated,
        format: {
            events: eventNames,
            leftEvent: eventNames[leftIndex] ?? "",
            rightEvent: eventNames[rightIndex] ?? "",
            hasOrigin: !!origin,
            hasTarget: !!parsed.target,
            seriesTargets: hasSeries
                ? series.map((s, i) => ({
                      name: s.name,
                      color: seriesColors[i],
                      selector: s.selectionId?.getSelector() ?? {},
                  }))
                : [],
            horizontal: style.orientation === ORIENTATIONS.horizontal,
            subtotalDiff: bars.some((b) => b.kind === BAR_KINDS.subtotal),
            hasStart: startBar !== null,
        },
        style,
    };
}
