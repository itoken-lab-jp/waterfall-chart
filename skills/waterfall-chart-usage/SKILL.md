---
name: waterfall-chart-usage
description: Power BI のカスタム ビジュアル「ウォーターフォール by itoken lab」（計画と実績の差、損益の段階、残高の増減などのウォーターフォール図）の入ったレポートを、PBIP の visual.json で修正するとき、グラフの見え方が意図どおりか不具合かを見分けるときに読む。フィールドの欄の選び方、設定のキー、意図した見た目、よくある目的ごとの書き方、できないこと。
---

# ウォーターフォール by itoken lab の使い方

この手引きは ウォーターフォール by itoken lab の版 1.15.15.0 に合わせてある。ビジュアルの版が違う場合は、同じ版の手引きを使用する。

## 進め方

- 書式ペインの設定は、visual.json の `visual.objects` に保存される。すべてのキー、既定値、選べる値、書式ペインでの場所は [reference.md](reference.md)。記載の無いキーは書いても効かない。キーを推測で作成しない。
- 値の書き方（`'文字'`・`true`・`12D`・色）は reference.md の「書き方」。表示単位や小数点以下の桁数のように数字に見える選択肢も、`'8'` のように文字で書く。
- グラフの形（比較する・合計する・起点から増減を積む）は書式の設定では選べない。どの欄にフィールドを配置するかで決まる。先に下の「フィールドの欄の選び方」を確認する。
- 書式ペインで選択すれば済むことは、書式ペインで選択する方が確実。visual.json を修正するのは、まとめて変更するときと、書式ペインを開けないとき。
- visual.json を修正したら、Power BI Desktop でレポートを開き直して確認する。開いたまま書き換えても読み込まれない。
- 表示が想定と違うときは、修正する前に下の「意図した見た目」を読む。不具合に見えて、意図した動作のことが多い。

## フィールドの欄の選び方

欄のキーと説明の一覧は reference.md の「フィールドの欄」。項目（科目・事業など）は `hierarchy` に配置する。列を 2 つ以上配置すると、上から順の階層としてドリルダウンできる。

| 作成するもの | 配置 | 棒の並び |
|---|---|---|
| 計画と実績の差（メジャーが別） | `value` にメジャーを比較する順に 2 つ以上 | 左端の合計、項目ごとの差、右端の合計 |
| 計画と実績の差（1 列に縦に並ぶ） | `event` にその列、`value` にメジャーを 1 つ | 同じ |
| 項目を合計する（損益の組み立て・費用の内訳） | `value` にメジャーを 1 つ | 項目ごとの値、最後の合計 |
| 起点からの増減（期首から期末の残高・歩留まり） | `origin` に起点のメジャー、`value` に増減のメジャーを 1 つ | 起点、項目ごとの増減、最後の合計 |
| 途中の小計（売上総利益・営業利益） | 上のどれかに加えて、`subtotal` に、行ごとの段階の名前を返す列 | 段階の最後に小計の棒 |
| 1 本の増減を事業などで色分けする | 上のどれかに加えて、`series` に列 | 増減の棒だけを色分け |
| 目標の線 | `target` にメジャー | |

- 費用は負の値で渡す。符号を反転する設定は無い。正の値のままだと増加として積まれる。
- `event` と、`value` の 2 つ以上のメジャーは併用できない。比較する形（`event`、または `value` が 2 つ以上）では `origin` も使えない。どちらも、グラフの代わりに修正の案内の文が出る。
- 両端・小計・最後の合計は、項目の値を足して計算する。比率や平均のように足せないメジャーは `value` に配置しない。

## 意図した見た目（不具合と取り違えやすいもの）

- **Y 軸が 0 から始まらず、合計の棒の根元に斜線が入る。** 増減を見やすくするため、既定で軸を切る。斜線は軸を切った印。0 から描画する場合は `valueAxis.startAtZero` を `true`、印だけを消す場合は `valueAxis.breakStyle` を `'none'`。
- **目盛りに単位が付かず、軸の左上に (百万) のように 1 回だけ出る。** 目盛りを数字だけにするための動作。自動の表示単位は、両端の合計ではなく増減の大きさで決める。
- **計画・見通し・実績の 3 つがあるのに、見通しが出ない。** 既定は両端だけをつなぐ。すべてをつなぐ場合は `layout.connectMode` を `'all'`。
- **左端と右端が逆、または想定と違う。** 既定は並びの最初と最後。`event` の列の並びはモデルの「列で並べ替え」に従う。並べ替えが無いと名前の順になる。モデルで並べ替えるか、`layout.leftEvent`・`layout.rightEvent` で指定する。
- **比較する形の小計が、軸から立たずに浮いている。** 比較する形の小計は、左端の合計からその段階までの差。区切りの中の差だけの合計ではない。`event` も 2 つ目の値も無い形では、小計はそこまでの累計で、軸から立つ。
- **比較する形の小計が、枠だけで塗られていない。** 増減の棒と区別するための既定。`columns.subtotalStyle` で変更する。
- **小計と最後の合計が同じ値で 2 本並ぶ。** すべての行に段階の名前があると、最後の小計と最後の合計が同じになる。`layout.totalShow` を `false` にする。
- **凡例で色分けしたのに、合計の棒は 1 色。** 合計の棒は色分けしない。色分けした増減の棒は、正の部分を上へ、負の部分を下へ分けて積むので、棒の長さは差し引きの増減より長くなる。差し引きの高さは接続線で読む。
- **凡例で色分けすると、増加・減少の色が効かない。** 増減の棒は凡例の値の色になる。色は「凡例の値の色を変更する」の例で変更する。
- **凡例の値を絞り込んだままページを移動して戻ると、色が変わる。** 残った値の色がテーマの別の色になる。絞り込んだ状態のページを最初に開いたときも同じ。絞り込みを解除すると元の色に戻る。常に同じ色にする場合は、「凡例の値の色を変更する」の例で値ごとに色を書く。
- **起点の値が、項目ごとの起点の合計にならない。** 既定は最初の項目の値。項目ごとに別の期首がある場合は `layout.originMode` を `'sum'`。
- **率が出ない。** 率は `dataLabels.rateType` で選ぶ。伸び率（`'growth'`）は比較する形だけ、寄与率（`'contribution'`）は比較する形と起点のある形だけ、構成比（`'share'`）は合計する形だけで計算する。合計の棒には出ない。
- **データ ラベルが一部の棒だけ出ない。** ほかのラベルや棒と重なり、置く場所が無いラベルは省く。値はツールヒントで確認できる。ビジュアルを大きくするか、文字を小さくする。
- **定数線が出ない。** 軸の範囲の外の値には線を引かない。`valueAxis.start`・`valueAxis.end` で範囲を広げる。`target` の線は軸の範囲に含めるので、必ず出る。
- **ドリルダウンすると、両端の値が変わる。** 両端は、表示している範囲（ドリルダウンした親）の計画と実績。左上の「事業A ＞ 製品A1」のような文字は現在の位置で、`layout.drillPathShow` で消せる。
- **フィルターで計画だけにすると、合計する形に変わる。** `event` の値が 1 つしか届かないと比較できないため。
- **軸のタイトル、グリッド線、凡例の位置が reference.md の既定と違う。** 保存していない項目は、レポートのテーマの値に従う。
- **警告のアイコンが出て、一部の項目しか無い。** 受け取れるのは行 30,000 件、凡例の値 2,000 個まで。フィルターで絞る。

## よくある目的

例は visual.json の `visual` の中身のうち `objects` の部分。既に同じオブジェクトの要素があれば、`selector` が同じ要素の `properties` に追加する。例のテーブル・列・メジャーの名前はサンプルのもので、実際のレポートの名前に置き換える。

### 計画・見通し・実績をすべてつなぐ

<!-- example: すべてをつなぐ -->
```json
{
  "objects": {
    "layout": [
      {
        "properties": {
          "connectMode": { "expr": { "Literal": { "Value": "'all'" } } }
        }
      }
    ]
  }
}
```

### 左端と右端を指定する

値は、`event` の列の値、またはメジャーの表示名。データに無い名前を書くと、既定の最初と最後に戻る。

<!-- example: 左端と右端 -->
```json
{
  "objects": {
    "layout": [
      {
        "properties": {
          "leftEvent": { "expr": { "Literal": { "Value": "'見通し'" } } },
          "rightEvent": { "expr": { "Literal": { "Value": "'実績'" } } }
        }
      }
    ]
  }
}
```

### 左端の内訳を積む

`value` に売上・限界利益・営業利益のメジャー、`hierarchy` に科目を配置し、売上の科目を積み上げてから売上の合計を表示する。`layout.hideZero` は、差が 0 の項目の棒を消す。両端と小計の値は変わらない。

<!-- example: 左端の内訳 -->
```json
{
  "objects": {
    "layout": [
      {
        "properties": {
          "leftBreakdown": { "expr": { "Literal": { "Value": "true" } } },
          "hideZero": { "expr": { "Literal": { "Value": "true" } } }
        }
      }
    ]
  }
}
```

### 大きい増減だけを残し、残りを 1 本にまとめる

`layout.order` は、増減の順が `'delta'`、増減の絶対値の順が `'absDelta'`。`others.count` は残す数。小計がある場合は、小計の区切りごとに並べ替え、区切りごとに残す。まとめる項目が 1 つだけの場合はまとめない。

<!-- example: 上位とその他 -->
```json
{
  "objects": {
    "layout": [
      {
        "properties": {
          "order": { "expr": { "Literal": { "Value": "'absDelta'" } } }
        }
      }
    ],
    "others": [
      {
        "properties": {
          "show": { "expr": { "Literal": { "Value": "true" } } },
          "count": { "expr": { "Literal": { "Value": "2D" } } },
          "label": { "expr": { "Literal": { "Value": "'その他の科目'" } } }
        }
      }
    ]
  }
}
```

### 最後の合計の名前を変更する

`layout.totalLabel` と `layout.totalShow` は、比較する形では効かない（右端が合計の代わりになる）。

<!-- example: 合計の名前 -->
```json
{
  "objects": {
    "layout": [
      {
        "properties": {
          "totalLabel": { "expr": { "Literal": { "Value": "'経常利益'" } } }
        }
      }
    ]
  }
}
```

### 億円で表示し、増減に伸び率を付ける

`valueAxis.unitType` の値は、`'3'` が千、`'4'` が万、`'6'` が百万、`'8'` が億。`valueAxis.unitText` は表示単位の後ろに付ける文字。データ ラベルは既定でオフで、表示単位は既定で Y 軸と同じ。

<!-- example: 億円と伸び率 -->
```json
{
  "objects": {
    "valueAxis": [
      {
        "properties": {
          "unitType": { "expr": { "Literal": { "Value": "'8'" } } },
          "unitText": { "expr": { "Literal": { "Value": "'円'" } } }
        }
      }
    ],
    "dataLabels": [
      {
        "properties": {
          "show": { "expr": { "Literal": { "Value": "true" } } },
          "precision": { "expr": { "Literal": { "Value": "'2'" } } },
          "rateType": { "expr": { "Literal": { "Value": "'growth'" } } }
        }
      }
    ]
  }
}
```

### 左端・増加・減少の色を変更する

`columns.startFill` は左端の合計（計画・期首など）だけの色。`columns.totalFill` は合計の棒の色で、`columns.startFill` が無ければ左端にも効く。

<!-- example: 棒の色 -->
```json
{
  "objects": {
    "columns": [
      {
        "properties": {
          "startFill": { "solid": { "color": { "expr": { "Literal": { "Value": "'#A6A6A6'" } } } } },
          "totalFill": { "solid": { "color": { "expr": { "Literal": { "Value": "'#12239E'" } } } } },
          "increaseFill": { "solid": { "color": { "expr": { "Literal": { "Value": "'#1AAB40'" } } } } },
          "decreaseFill": { "solid": { "color": { "expr": { "Literal": { "Value": "'#D64554'" } } } } }
        }
      }
    ]
  }
}
```

### 凡例の値の色を変更する

`series` に配置した列 `組織[事業]` の値が「事業A」の部分だけを変更する。色のキーは `columns.fill` で、必ず `selector` を付ける。`selector` を付けるキーは、このビジュアルではこれだけ。色を書いていないほかの値は、テーマの色のまま変わらない。

<!-- example: 凡例の値の色 -->
```json
{
  "objects": {
    "columns": [
      {
        "properties": {
          "fill": { "solid": { "color": { "expr": { "Literal": { "Value": "'#1AAB40'" } } } } }
        },
        "selector": {
          "data": [
            {
              "scopeId": {
                "Comparison": {
                  "ComparisonKind": 0,
                  "Left": { "Column": { "Expression": { "SourceRef": { "Entity": "組織" } }, "Property": "事業" } },
                  "Right": { "Literal": { "Value": "'事業A'" } }
                }
              }
            }
          ]
        }
      }
    ]
  }
}
```

### 比較する形の小計を塗る

`'fill'` は増減の色を透かして塗る。濃さは `columns.subtotalTransparency`（既定 50）。

<!-- example: 小計を塗る -->
```json
{
  "objects": {
    "columns": [
      {
        "properties": {
          "subtotalStyle": { "expr": { "Literal": { "Value": "'fill'" } } },
          "subtotalTransparency": { "expr": { "Literal": { "Value": "30D" } } }
        }
      }
    ]
  }
}
```

### 横向きにして、軸を 0 から描画する

横向きにしても、キーは変わらない。項目の軸は `categoryAxis`、値の軸は `valueAxis` のまま。書式ペインの名前は、項目の軸が「Y 軸」、値の軸が「X 軸」に入れ替わる。

<!-- example: 横向き -->
```json
{
  "objects": {
    "layout": [
      {
        "properties": {
          "orientation": { "expr": { "Literal": { "Value": "'horizontal'" } } }
        }
      }
    ],
    "valueAxis": [
      {
        "properties": {
          "startAtZero": { "expr": { "Literal": { "Value": "true" } } }
        }
      }
    ]
  }
}
```

### 決まった値に線を引く

書式ペインではなく分析ペインにある。`constantLine.value` は表示単位で割る前の値。

<!-- example: 定数線 -->
```json
{
  "objects": {
    "constantLine": [
      {
        "properties": {
          "show": { "expr": { "Literal": { "Value": "true" } } },
          "value": { "expr": { "Literal": { "Value": "200000000D" } } },
          "labelText": { "expr": { "Literal": { "Value": "'基準'" } } },
          "labelShow": { "expr": { "Literal": { "Value": "true" } } },
          "labelStyle": { "expr": { "Literal": { "Value": "'both'" } } }
        }
      }
    ]
  }
}
```

## できないことと、代わりの手段

- **条件付き書式（fx）で色を決める。** 増加・減少・合計の色か、凡例の値ごとの色を使う。
- **特定の項目の棒だけ色を変更する。** 色は、増加・減少・合計・起点・その他の種類ごと。項目を分ける列を `series` に配置すれば、値ごとに色を決められる。
- **ビジュアルの「…」のメニューで並べ替える。** `layout.order` で選ぶ。データの順（`'data'`）は、モデルの「列で並べ替え」に従う。
- **定数線を 2 本以上引く。** 定数線は 1 本。もう 1 本は `target` にメジャーを配置する。
- **小計の位置を書式で指定する。** 段階の名前を返す列をモデルに用意し、`subtotal` に配置する。名前が空の行は小計に入らない。
- **凡例の値の `selector` を推測で書く。** 迷ったら、Desktop の書式ペインで 1 つ設定して保存し、visual.json に書かれた形に合わせる。
