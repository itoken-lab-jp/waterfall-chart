# ウォーターフォールの設定キーの一覧

<!-- 生成したファイル。手で直さない。作り直しは docs の usage-skill の手順（UPDATE_USAGE=1 で作品の usage の試験を走らせる） -->

## 書き方

visual.json の `visual.objects.<オブジェクト>` に、`[{ "properties": { "<キー>": { "expr": { "Literal": { "Value": "…" } } } } }]` の形で書く。値の書き方：

- 文字・選択：`'値'`（単引用符で囲む。中の単引用符は 2 つ重ねる）
- 真偽：`true` / `false`
- 数：`12D`（D を付ける）
- 色：`{ "solid": { "color": { "expr": { "Literal": { "Value": "'#RRGGBB'" } } } } }`（Literal の代わりにテーマの色 `ThemeDataColor` も書ける）
- 「適用先ごと」の欄は、`properties` と並べて `selector` を付けた要素に書く。書き方は SKILL.md の「凡例の値の色を変更する」
- 書いていないキーは既定値。選べる値の表示名は書式ペインでの名前で、visual.json には左の値を書く

## フィールドの欄

visual.json の `visual.query.queryState.<キー>.projections` に、フィールドを並べる。

| 視覚化ペインの名前 | キー | 種類 | 説明 |
|---|---|---|---|
| カテゴリ | `hierarchy` | 列 | 項目。事業 > 製品 > 科目 > 明細 のように上から順に入れる。複数入れるとドリルダウンできる |
| 値 | `value` | 値 | 1 つなら項目の値を積む。2 つ以上なら、入れた順に比べるもの（計画・実績など）とみなして差を並べる |
| 比較 | `event` | 列 | 比べるものの名前の列（計画・実績、前年・今年、期首・期末、店舗 A・B、施策の前後など）。値は 1 つにする。左端と右端は、既定で並びの最初と最後 |
| 起点 | `origin` | 値 | 期首の残高など。起点から項目の値を積み、最後の合計を起点 + 増減で出す |
| 小計 | `subtotal` | 列 | 行ごとに、その行を締める小計の名前を持つ列（売上高と売上原価の行は「売上総利益」など）。空の行は小計に入れない |
| 凡例 | `series` | 列 | 1 本の増減を、凡例の値ごとの色で積む |
| 目標 | `target` | 値 | 目標の値に線を引く |
| ツールヒント | `tooltips` | 値 | ツールヒントに足す値 |

## ウォーターフォール

| 書式ペイン | キー | 型 | 既定 | 選べる値 | 説明 |
|---|---|---|---|---|---|
| 向き | `layout.orientation` | 選択 | `vertical` | `vertical`（縦）、`horizontal`（横） |  |
| つなぎ方 | `layout.connectMode` | 選択 | `ends` | `ends`（両端だけ）、`all`（すべてを順に） |  |
| 左端 | `layout.leftEvent` | 選択 |  | データで決まる（書式ペインの一覧の値） |  |
| 右端 | `layout.rightEvent` | 選択 |  | データで決まる（書式ペインの一覧の値） |  |
| 左端の内訳を積む | `layout.leftBreakdown` | 真偽 | `false` |  | 左端の合計の前に、左端の値を項目ごとに 0 から積み上げる（売上の科目を積んでから売上の合計へ、など）。値が無い項目は積まない |
| 並び | `layout.order` | 選択 | `data` | `data`（データの順）、`delta`（増減の大きい順）、`absDelta`（増減の絶対値の大きい順） |  |
| 起点の取り方 | `layout.originMode` | 選択 | `first` | `first`（最初の項目の値）、`sum`（項目の合計） | 起点は項目ごとに評価されて届く。どの項目でも同じ値（期首の残高など）なら最初の項目の値、項目ごとに期首を持つなら項目の合計 |
| 最後の合計 | `layout.totalShow` | 真偽 | `true` |  |  |
| 最後の合計の名前 | `layout.totalLabel` | 文字 |  |  |  |
| 0 の項目を隠す | `layout.hideZero` | 真偽 | `false` |  | 増減が 0 の項目の棒と名前を出さない。凡例の値ごとの増減が打ち消し合って 0 になる項目は残す。左端・右端・小計の値は隠した項目も含めて出す |
| ドリルの位置 | `layout.drillPathShow` | 真偽 | `true` |  | ドリルダウンや絞り込みで、表示している項目の上の階層が 1 つに決まるとき、その位置（事業A ＞ 製品A1 など）を左上に出す |
| 画像のコピー | `layout.copyButton` | 真偽 | `true` |  | マウスを乗せたとき、右下に「画像としてコピー」のボタンを出す。押すと、スクロールで隠れた所も含めたグラフ全体を画像としてクリップボードに入れ（とても大きいグラフは見えている範囲）、PowerPoint などに貼れる |

## X 軸

| 書式ペイン | キー | 型 | 既定 | 選べる値 | 説明 |
|---|---|---|---|---|---|
| 値 ＞ 値 | `categoryAxis.show` | 真偽 | `true` |  |  |
| 値 ＞ フォント | `categoryAxis.fontFamily` | 書式（fontFamily） | `Segoe UI` |  |  |
| 値 ＞ フォント | `categoryAxis.fontSize` | 書式（fontSize） | `9` |  |  |
| 値 ＞ フォント | `categoryAxis.bold` | 真偽 | `false` |  |  |
| 値 ＞ フォント | `categoryAxis.italic` | 真偽 | `false` |  |  |
| 値 ＞ フォント | `categoryAxis.underline` | 真偽 | `false` |  |  |
| 値 ＞ カラー | `categoryAxis.labelColor` | 色 | `#605E5C` |  |  |
| 値 ＞ 高さの最大値 (%) | `categoryAxis.maxHeight` | 数 | `25` |  |  |
| 合計のラベル ＞ フォント | `categoryAxis.totalFontFamily` | 書式（fontFamily） | `Segoe UI` |  |  |
| 合計のラベル ＞ フォント | `categoryAxis.totalFontSize` | 書式（fontSize） | `9` |  |  |
| 合計のラベル ＞ フォント | `categoryAxis.totalBold` | 真偽 | `true` |  |  |
| 合計のラベル ＞ フォント | `categoryAxis.totalItalic` | 真偽 | `false` |  |  |
| 合計のラベル ＞ フォント | `categoryAxis.totalUnderline` | 真偽 | `false` |  |  |
| 合計のラベル ＞ カラー | `categoryAxis.totalColor` | 色 |  |  |  |
| タイトル ＞ タイトル | `categoryAxis.titleShow` | 真偽 | `false` |  |  |
| タイトル ＞ タイトル テキスト | `categoryAxis.titleText` | 文字 |  |  |  |
| タイトル ＞ スタイル | `categoryAxis.titleStyle` | 選択 | `showTitleOnly` | `showTitleOnly`（タイトルのみを表示）、`showUnitOnly`（単位のみを表示）、`showBoth`（両方を表示） |  |
| タイトル ＞ フォント | `categoryAxis.titleFontFamily` | 書式（fontFamily） | `DIN` |  |  |
| タイトル ＞ フォント | `categoryAxis.titleFontSize` | 書式（fontSize） | `12` |  |  |
| タイトル ＞ フォント | `categoryAxis.titleBold` | 真偽 | `false` |  |  |
| タイトル ＞ フォント | `categoryAxis.titleItalic` | 真偽 | `false` |  |  |
| タイトル ＞ フォント | `categoryAxis.titleUnderline` | 真偽 | `false` |  |  |
| タイトル ＞ カラー | `categoryAxis.titleColor` | 色 | `#252423` |  |  |
| レイアウト ＞ カテゴリの最小幅 (px) | `categoryAxis.minCategoryWidth` | 数 | `20` |  |  |
| レイアウト ＞ 初期スクロール位置 | `categoryAxis.scrollStart` | 選択 | `start` | `start`（開始）、`end`（終了） |  |

## Y 軸

| 書式ペイン | キー | 型 | 既定 | 選べる値 | 説明 |
|---|---|---|---|---|---|
| 範囲 ＞ 最小値 | `valueAxis.start` | 文字 |  |  | 入れると軸を切る・0 から描くより優先する。0 より大きい値なら、合計の棒に切った印を付ける |
| 範囲 ＞ 最大値 | `valueAxis.end` | 文字 |  |  |  |
| 範囲 ＞ 0 から描く | `valueAxis.startAtZero` | 真偽 | `false` |  | オフ（既定）では増減が見やすいように軸を切り、合計の棒に切った印を付ける |
| 範囲 ＞ 切った印 | `valueAxis.breakStyle` | 選択 | `slash` | `slash`（斜線）、`wave`（波線）、`none`（なし） | 軸を切ったとき、合計の棒の根元に入れる切れ目 |
| 範囲 ＞ 範囲の反転 | `valueAxis.invertRange` | 真偽 | `false` |  |  |
| 範囲 ＞ 範囲を丸める | `valueAxis.roundRange` | 真偽 | `true` |  |  |
| 範囲 ＞ 目盛りの本数 (目安) | `valueAxis.tickCount` | 文字 |  |  | 空なら自動。数を入れると、その本数以内で切りのいい目盛りにする（数字が重なるなら本数を減らす） |
| 値 ＞ 値 | `valueAxis.show` | 真偽 | `true` |  |  |
| 値 ＞ フォント | `valueAxis.fontFamily` | 書式（fontFamily） | `Segoe UI` |  |  |
| 値 ＞ フォント | `valueAxis.fontSize` | 書式（fontSize） | `9` |  |  |
| 値 ＞ フォント | `valueAxis.bold` | 真偽 | `false` |  |  |
| 値 ＞ フォント | `valueAxis.italic` | 真偽 | `false` |  |  |
| 値 ＞ フォント | `valueAxis.underline` | 真偽 | `false` |  |  |
| 値 ＞ カラー | `valueAxis.labelColor` | 色 | `#605E5C` |  |  |
| 値 ＞ 表示単位 | `valueAxis.unitType` | 選択 | `auto` | `auto`（自動）、`0`（なし）、`1`（十）、`2`（百）、`3`（千）、`4`（万）、`5`（十万）、`6`（百万）、`7`（千万）、`8`（億）、`9`（十億）、`10`（百億）、`11`（千億）、`12`（兆） | 自動は増減の大きさで決める。データ ラベルは既定でこの単位 |
| 値 ＞ 単位の表記 | `valueAxis.unitNotation` | 選択 | `japanese` | `japanese`（日本語（万・億））、`standard`（英語（K・M・bn）） |  |
| 値 ＞ 小数点以下の桁数 | `valueAxis.precision` | 選択 | `auto` | `auto`（自動）、`0`（0）、`1`（1）、`2`（2）、`3`（3） |  |
| 値 ＞ 軸の位置を切り替える | `valueAxis.switchPosition` | 真偽 | `false` |  |  |
| タイトル ＞ タイトル | `valueAxis.titleShow` | 真偽 | `true` |  |  |
| タイトル ＞ タイトル テキスト | `valueAxis.titleText` | 文字 |  |  |  |
| タイトル ＞ スタイル | `valueAxis.titleStyle` | 選択 | `showTitleOnly` | `showTitleOnly`（タイトルのみを表示）、`showUnitOnly`（単位のみを表示）、`showBoth`（両方を表示） |  |
| タイトル ＞ フォント | `valueAxis.titleFontFamily` | 書式（fontFamily） | `DIN` |  |  |
| タイトル ＞ フォント | `valueAxis.titleFontSize` | 書式（fontSize） | `12` |  |  |
| タイトル ＞ フォント | `valueAxis.titleBold` | 真偽 | `false` |  |  |
| タイトル ＞ フォント | `valueAxis.titleItalic` | 真偽 | `false` |  |  |
| タイトル ＞ フォント | `valueAxis.titleUnderline` | 真偽 | `false` |  |  |
| タイトル ＞ カラー | `valueAxis.titleColor` | 色 | `#252423` |  |  |
| 単位ラベル ＞ 単位ラベルの表示 | `valueAxis.unitShow` | 真偽 | `true` |  |  |
| 単位ラベル ＞ 単位の追加文字 | `valueAxis.unitText` | 文字 |  |  |  |
| 単位ラベル ＞ 位置 | `valueAxis.unitPosition` | 選択 | `valueAxisTop` | `valueAxisTop`（Y 軸の上 (左上)）、`plotTopRight`（プロット エリアの右上）、`none`（非表示） |  |
| 単位ラベル ＞ スタイル | `valueAxis.unitStyle` | 選択 | `parentheses` | `parentheses`（(百万円)）、`withPrefix`（(単位: 百万円)） |  |
| 単位ラベル ＞ 表示単位（百万など）を付ける | `valueAxis.unitIncludeDisplayUnit` | 真偽 | `true` |  |  |
| 単位ラベル ＞ 単位文字サイズ | `valueAxis.unitFontSize` | 書式（fontSize） |  |  |  |
| 単位ラベル ＞ 単位カラー | `valueAxis.unitColor` | 色 |  |  |  |

## 凡例

| 書式ペイン | キー | 型 | 既定 | 選べる値 | 説明 |
|---|---|---|---|---|---|
| 凡例 | `legend.show` | 真偽 | `true` |  |  |
| オプション ＞ 位置 | `legend.position` | 選択 | `Top` | `Top`（上詰め (左)）、`TopCenter`（上詰め (中央)）、`TopRight`（上詰め (右)）、`Bottom`（下詰め (左)）、`BottomCenter`（下詰め (中央)）、`BottomRight`（下詰め (右)）、`Left`（左上）、`LeftCenter`（左中央）、`LeftBottom`（左下）、`Right`（右上）、`RightCenter`（右中央）、`RightBottom`（右下） |  |
| オプション ＞ 行数 | `legend.rows` | 選択 | `one` | `one`（1 行）、`two`（2 行） | 上・下に置いた凡例を並べる行の数。入りきらない項目は、この行数ずつページに分けて矢印で送る |
| テキスト ＞ フォント | `legend.fontFamily` | 書式（fontFamily） | `Segoe UI` |  |  |
| テキスト ＞ フォント | `legend.fontSize` | 書式（fontSize） | `10` |  |  |
| テキスト ＞ フォント | `legend.bold` | 真偽 | `false` |  |  |
| テキスト ＞ フォント | `legend.italic` | 真偽 | `false` |  |  |
| テキスト ＞ フォント | `legend.underline` | 真偽 | `false` |  |  |
| テキスト ＞ カラー | `legend.labelColor` | 色 | `#605E5C` |  |  |
| タイトル ＞ タイトル | `legend.titleShow` | 真偽 | `true` |  |  |
| タイトル ＞ タイトル テキスト | `legend.titleText` | 文字 |  |  |  |

## グリッド線

| 書式ペイン | キー | 型 | 既定 | 選べる値 | 説明 |
|---|---|---|---|---|---|
| 横 ＞ 横 | `gridlines.horizontalShow` | 真偽 | `true` |  |  |
| 横 ＞ カラー | `gridlines.horizontalColor` | 色 | `#E1DFDD` |  |  |
| 横 ＞ 透過性 (%) | `gridlines.horizontalTransparency` | 数 | `0` |  |  |
| 横 ＞ 線のスタイル | `gridlines.horizontalStyle` | 選択 | `dotted` | `solid`（実線）、`dashed`（破線）、`dotted`（点線）、`custom`（カスタム） |  |
| 横 ＞ ダッシュ配列 | `gridlines.horizontalDashArray` | 文字 |  |  |  |
| 横 ＞ 幅で拡大縮小 | `gridlines.horizontalScaleWithWidth` | 真偽 | `false` |  |  |
| 横 ＞ ダッシュ キャップ | `gridlines.horizontalDashCap` | 選択 | `none` | `none`（フラット）、`round`（丸）、`square`（四角） |  |
| 横 ＞ 幅 (px) | `gridlines.horizontalWidth` | 数 | `1` |  |  |

## 棒

| 書式ペイン | キー | 型 | 既定 | 選べる値 | 説明 |
|---|---|---|---|---|---|
| 色 ＞ 増加 | `columns.increaseFill` | 色 |  |  |  |
| 色 ＞ 減少 | `columns.decreaseFill` | 色 |  |  |  |
| 色 ＞ 合計 | `columns.totalFill` | 色 |  |  | 右端・小計・最後の合計の棒（起点の色を決めなければ、左端の合計も） |
| 色 ＞ 起点 | `columns.startFill` | 色 |  |  | 左端の合計（計画・前年・期首など）の棒。空なら合計の色 |
| 色 ＞ その他 | `columns.othersFill` | 色 |  |  |  |
| 色 ＞ 小計の見せ方 | `columns.subtotalStyle` | 選択 | `outline` | `outline`（枠だけ）、`fill`（透かす）、`hatch`（斜線）、`dashed`（点線の枠） | 比べる形で小計を挟んだときの、浮いた小計の棒。ふつうの増減の棒と見分けやすいように描き分ける |
| 色 ＞ 小計の透過性 (%) | `columns.subtotalTransparency` | 数 | `50` |  | 比べる形で小計を挟んだときの、浮いた小計の棒。色は増加・減少の色 |
| 凡例の色 ＞ （適用先） ＞ カラー | `columns.fill` | 色 |  |  | 適用先ごとにだけ書く（selector）。 |
| レイアウト ＞ 外側のパディング (%) | `columns.outerPadding` | 数 |  |  |  |
| レイアウト ＞ カテゴリ間のスペース (%) | `columns.categorySpacing` | 数 | `20` |  |  |
| レイアウト ＞ 角丸 (px) | `columns.cornerRadius` | 数 | `0` |  |  |

## 詳細

| 書式ペイン | キー | 型 | 既定 | 選べる値 | 説明 |
|---|---|---|---|---|---|
| その他にまとめる | `others.show` | 真偽 | `false` |  |  |
| 最大の内訳 | `others.count` | 数 | `5` |  | 区切りごとに、増減の絶対値の大きいものをこの数だけ残し、残りを 1 本にまとめる |
| まとめた棒の名前 | `others.label` | 文字 |  |  |  |

## 接続線

| 書式ペイン | キー | 型 | 既定 | 選べる値 | 説明 |
|---|---|---|---|---|---|
| 接続線 | `connectors.show` | 真偽 | `true` |  |  |
| カラー | `connectors.color` | 色 |  |  |  |
| 幅 (px) | `connectors.width` | 数 | `1` |  |  |
| 線のスタイル | `connectors.lineStyle` | 選択 | `solid` | `solid`（実線）、`dashed`（破線）、`dotted`（点線） |  |

## データ ラベル

| 書式ペイン | キー | 型 | 既定 | 選べる値 | 説明 |
|---|---|---|---|---|---|
| データ ラベル | `dataLabels.show` | 真偽 | `false` |  |  |
| オプション ＞ 方向 | `dataLabels.orientation` | 選択 | `horizontal` | `horizontal`（横）、`vertical`（縦） |  |
| オプション ＞ 位置 | `dataLabels.position` | 選択 | `auto` | `auto`（自動）、`insideTop`（内側上）、`outsideEnd`（外側上）、`insideCenter`（内側中央）、`insideBottom`（内側下） |  |
| 値 ＞ フォント | `dataLabels.fontFamily` | 書式（fontFamily） | `Segoe UI` |  |  |
| 値 ＞ フォント | `dataLabels.fontSize` | 書式（fontSize） | `9` |  |  |
| 値 ＞ フォント | `dataLabels.bold` | 真偽 | `false` |  |  |
| 値 ＞ フォント | `dataLabels.italic` | 真偽 | `false` |  |  |
| 値 ＞ フォント | `dataLabels.underline` | 真偽 | `false` |  |  |
| 値 ＞ カラー | `dataLabels.color` | 色 |  |  |  |
| 値 ＞ 表示単位 | `dataLabels.unitType` | 選択 | `auto` | `auto`（Y 軸と同じ）、`0`（なし）、`1`（十）、`2`（百）、`3`（千）、`4`（万）、`5`（十万）、`6`（百万）、`7`（千万）、`8`（億）、`9`（十億）、`10`（百億）、`11`（千億）、`12`（兆） |  |
| 値 ＞ 小数点以下の桁数 | `dataLabels.precision` | 選択 | `auto` | `auto`（自動）、`0`（0）、`1`（1）、`2`（2）、`3`（3） |  |
| 値 ＞ 増加に + を付ける | `dataLabels.plusSign` | 真偽 | `true` |  |  |
| 値 ＞ マイナス | `dataLabels.negativeStyle` | 選択 | `minus` | `minus`（-1,234）、`triangle`（▲1,234）、`whiteTriangle`（△1,234）、`parentheses`（(1,234)） |  |
| 値 ＞ 0 | `dataLabels.zeroStyle` | 選択 | `zero` | `zero`（0）、`plusMinus`（±0）、`dash`（-） |  |
| 値 ＞ 丸めて 0 のマイナスに符号 | `dataLabels.negativeZero` | 真偽 | `true` |  |  |
| 値 ＞ 符号の色 | `dataLabels.toneMode` | 選択 | `none` | `none`（色なし）、`bad`（マイナスだけ）、`both`（プラスとマイナス） | 棒の外のラベルと、背景を付けたラベルに効く。棒の中のラベルは、棒の色に合わせて読める色を自動で選ぶ |
| 値 ＞ プラスの色 | `dataLabels.positiveColor` | 色 | `#1AAB40` |  |  |
| 値 ＞ マイナスの色 | `dataLabels.negativeColor` | 色 | `#D64554` |  |  |
| 値 ＞ 率 | `dataLabels.rateType` | 選択 | `none` | `none`（なし）、`growth`（伸び率（差 ÷ その項目の左端の値））、`contribution`（寄与率（差 ÷ 左端の合計））、`share`（構成比（値 ÷ 最後の合計）） | 増減の棒のラベルとツールヒントに率を足す。伸び率・寄与率は比べる形、構成比は合流の形 |
| 合計のラベル ＞ フォント | `dataLabels.totalFontFamily` | 書式（fontFamily） | `Segoe UI` |  |  |
| 合計のラベル ＞ フォント | `dataLabels.totalFontSize` | 書式（fontSize） | `9` |  |  |
| 合計のラベル ＞ フォント | `dataLabels.totalBold` | 真偽 | `true` |  |  |
| 合計のラベル ＞ フォント | `dataLabels.totalItalic` | 真偽 | `false` |  |  |
| 合計のラベル ＞ フォント | `dataLabels.totalUnderline` | 真偽 | `false` |  |  |
| 合計のラベル ＞ カラー | `dataLabels.totalColor` | 色 |  |  |  |
| 背景 ＞ 背景 | `dataLabels.backgroundShow` | 真偽 | `false` |  |  |
| 背景 ＞ カラー | `dataLabels.backgroundColor` | 色 | `#000000` |  |  |
| 背景 ＞ 透過性 (%) | `dataLabels.backgroundTransparency` | 数 | `90` |  |  |
| 文字の縁 ＞ 文字の縁 | `dataLabels.haloShow` | 真偽 | `false` |  |  |
| 文字の縁 ＞ カラー | `dataLabels.haloColor` | 色 | `#FFFFFF` |  |  |
| 文字の縁 ＞ 幅 (px) | `dataLabels.haloWidth` | 数 | `3` |  |  |

## 目標

| 書式ペイン | キー | 型 | 既定 | 選べる値 | 説明 |
|---|---|---|---|---|---|
| 目標の線 | `target.show` | 真偽 | `true` |  |  |
| カラー | `target.color` | 色 | `#252423` |  |  |
| 幅 (px) | `target.width` | 数 | `1.5` |  |  |
| 線のスタイル | `target.lineStyle` | 選択 | `dashed` | `solid`（実線）、`dashed`（破線）、`dotted`（点線） |  |
| グラフの中の名前と値 | `target.labelShow` | 真偽 | `false` |  | 名前は凡例に出す。オンにすると、グラフの中の線の上にも名前と値を出す |

## 定数線

| 書式ペイン | キー | 型 | 既定 | 選べる値 | 説明 |
|---|---|---|---|---|---|
| 定数線 | `constantLine.show` | 真偽 | `false` |  |  |
| 線 ＞ 値 | `constantLine.value` | 数 | `0` |  |  |
| 線 ＞ 名前 | `constantLine.labelText` | 文字 |  |  |  |
| 線 ＞ カラー | `constantLine.color` | 色 | `#605E5C` |  |  |
| 線 ＞ 透過性 (%) | `constantLine.transparency` | 数 | `0` |  |  |
| 線 ＞ 線のスタイル | `constantLine.lineStyle` | 選択 | `dashed` | `solid`（実線）、`dashed`（破線）、`dotted`（点線）、`custom`（カスタム） |  |
| 線 ＞ ダッシュ配列 | `constantLine.dashArray` | 文字 |  |  |  |
| 線 ＞ 幅で拡大縮小 | `constantLine.scaleWithWidth` | 真偽 | `true` |  |  |
| 線 ＞ ダッシュ キャップ | `constantLine.dashCap` | 選択 | `none` | `none`（フラット）、`round`（丸）、`square`（四角） |  |
| 線 ＞ 幅 (px) | `constantLine.width` | 数 | `1` |  |  |
| 線 ＞ 位置 | `constantLine.layer` | 選択 | `front` | `back`（背面）、`front`（前面） |  |
| 網掛け領域 ＞ 網掛け領域 | `constantLine.shadeShow` | 真偽 | `false` |  |  |
| 網掛け領域 ＞ 位置 | `constantLine.shadeRegion` | 選択 | `below` | `below`（値より小さい側）、`above`（値より大きい側） |  |
| 網掛け領域 ＞ 線の色を一致させる | `constantLine.shadeMatchLine` | 真偽 | `false` |  |  |
| 網掛け領域 ＞ カラー | `constantLine.shadeColor` | 色 | `#E1DFDD` |  |  |
| 網掛け領域 ＞ 透過性 (%) | `constantLine.shadeTransparency` | 数 | `40` |  |  |
| データ ラベル ＞ データ ラベル | `constantLine.labelShow` | 真偽 | `true` |  |  |
| データ ラベル ＞ 水平方向の位置 | `constantLine.labelHorizontal` | 選択 | `left` | `left`（左へ移動）、`right`（右へ移動） |  |
| データ ラベル ＞ 縦位置 | `constantLine.labelVertical` | 選択 | `top` | `top`（上）、`bottom`（下） |  |
| データ ラベル ＞ スタイル | `constantLine.labelStyle` | 選択 | `value` | `value`（データ値）、`name`（名前）、`both`（両方） |  |
| データ ラベル ＞ カラー | `constantLine.labelColor` | 色 | `#605E5C` |  |  |
| データ ラベル ＞ テキストのサイズ | `constantLine.labelFontSize` | 数 | `9` |  |  |
| データ ラベル ＞ 小数点以下桁数の値 | `constantLine.labelPrecision` | 選択 | `auto` | `auto`（自動）、`0`（0）、`1`（1）、`2`（2）、`3`（3） |  |
| データ ラベル ＞ ラベルの重なりを避ける | `constantLine.labelAvoidOverlap` | 真偽 | `true` |  |  |

## プロットエリアの背景

| 書式ペイン | キー | 型 | 既定 | 選べる値 | 説明 |
|---|---|---|---|---|---|
| 背景色 | `plotArea.backgroundColor` | 色 |  |  |  |
| 透過性 (%) | `plotArea.backgroundColorTransparency` | 数 | `0` |  |  |

## 書式ペインに出ないキー

ビジュアルが自分で保存する値（見る人の操作）や、前の版の置き場所を読むために残しているキー。capabilities.json の表示名を載せる。意味は SKILL.md。

| キー | 型 | capabilities の表示名 |
|---|---|---|
| `legend.showTitle` | 真偽 | タイトル（テーマの値） |
| `categoryAxis.maxMarginFactor` | 数 | 高さの最大値（テーマの値） |
| `categoryAxis.showAxisTitle` | 真偽 | タイトル（テーマの値） |
| `valueAxis.showAxisTitle` | 真偽 | タイトル（テーマの値） |
| `valueAxis.gridlineShow` | 真偽 | グリッド線（テーマの値） |
| `valueAxis.gridlineColor` | 色 | グリッド線の色（テーマの値） |
| `valueAxis.gridlineStyle` | 選択 | グリッド線の線種（テーマの値） |
| `valueAxis.gridlineThickness` | 数 | グリッド線の幅（テーマの値） |

