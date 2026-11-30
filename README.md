# おでかけナビ 〜今日、子どもとどこ行く？

子連れ向けのおでかけスポット検索サイト。関東1都6県＋山梨・静岡・福島・長野の施設とファミリー向けホテルを掲載しています。

公開URL: https://odekakenavi.github.io/odekake-navi/

## フォルダ構成

`odekake-navi` リポジトリの実際の構成です（公開URLとの対応は、次の「リポジトリと公開URLの対応」を参照）。

```
/
├─ .github/workflows/     公開の自動化（pages.yml）
├─ index.html             アプリ本体（データは data/ から読み込み）
├─ README.md / LICENSE / .gitignore
│
├─ data/                  施設・ホテル・イベントのデータ
│   ├─ spots.json           施設データ
│   ├─ hotels.json          ホテルデータ
│   ├─ transit_table.json   電車の所要時間表（ターミナル100駅→各施設）
│   └─ event-data.json      イベント特集用データ（merge-event-data.js で spots.json に反映）
│
├─ photo/                 画像（公開時は /img/ になる）
│   ├─ spots/               施設の写真（→ /img/spots/）
│   ├─ cat-*.webp           ジャンル別の代替画像
│   ├─ hero.webp / header.webp / operator.webp
│   └─ howto-*.webp         使い方の説明用画像
│
├─ omikuji/               新春おでかけおみくじ（12/26〜成人の日だけ）
│   ├─ index.html           おみくじ本体（/odekake-navi/omikuji/）
│   └─ banner.js            トップ・特集ページに出すバナー／ポップアップ／☰メニューの項目
│
├─ site/                  公開の組み立て元（build-public.js が _public/ に配置）
│   ├─ root-files/          公開URLの直下（/odekake-navi/ 直下）に置くファイル
│   │   ├─ service-worker.js / site-ui.js / manifest.webmanifest
│   │   ├─ sitemap.xml（ひな形。公開時に自動で作り直される）/ robots.txt / llms.txt / 404.html
│   │   ├─ 画像: icon-192.png, pwa-*.png, favicon-*.png, apple-touch-icon.png, og-image.png, header.webp, operator.webp
│   │   ├─ 検索エンジン認証・通知: BingSiteAuth.xml, google….html, IndexNow のキーファイル（消さない）
│   │   ├─ _slug_manifest.json
│   │   └─ minna/
│   ├─ area/                エリア特集（フォルダのみ）
│   ├─ feature/             目的別などの特集（フォルダのみ）
│   ├─ event/ season/ age/  イベント・季節・年齢の特集ページ
│   └─ img/spots/           旧い画像置き場（公開されない。足りない分だけ補完）
│
├─ tools/                 ページ生成・チェック用スクリプト
│   ├─ build-public.js         公開用フォルダ（_public/）の組み立て
│   ├─ refresh-static-pages.js 施設・地域・季節ページと sitemap.xml の自動生成
│   ├─ check-site.js           公開前チェック（sitemapとページの対応・noindex・canonical・リンク切れ）
│   ├─ layout.js               公開URLの対応表
│   ├─ build-static-pages.js   施設ページ・地域ページの生成
│   ├─ build-area-pages.js     複数市区町村をまとめたエリア特集の生成
│   ├─ build-event-pages.js    イベント特集（/event/…）の生成
│   ├─ build-holiday-pages.js  年末年始・冬休み特集（/event/fuyuyasumi/）の生成
│   ├─ build-feature-pages.js  目的別（/purpose/…）・雨の日・無料・赤ちゃん向けの特集の生成
│   ├─ site-header.js          静的ページ共通のヘッダー・☰メニュー・イベントの並び順
│   ├─ merge-event-data.js     event-data.json を spots.json に反映
│   ├─ check-data-blocks.js    データ整合チェック（ファイルは書き換えない）
│   ├─ calc-station-walk.js    最寄駅・徒歩分の照合（stations.csv を使用）
│   ├─ stations.csv            駅データ（calc-station-walk.js と Actions のチェックは tools/data/stations.csv を探す。置き場所に注意）
│   ├─ apply-photos.js / find-commons-photos.js / check-asoview-links.js / check-urls.js
│   ├─ omikuji-banner.js / place-build.js / facility-rollout-list.json
│   └─ archive/                一回きりの作業ファイル
│
├─ backend/               サイトからは読まれない運用用コード
│   ├─ weather-proxy-worker.js   天気APIのプロキシ（Cloudflare Worker）
│   ├─ worker-hardening.js       Worker側の対策サンプル
│   └─ gas-hardening.js          みんなのおでかけ（GAS）側の入力対策サンプル
│
├─ docs/                  仕様メモ（experiences.md ＝「実際に行ったよ」の設計メモ）
│
└─ spot/                  確認用の作業ファイル（candidates.json / photo-choices.json / review.html）。build-public.js の対象外のため公開されない
```

公開される chiba/ tokyo/ kanagawa/ … や event/ season/ purpose/ free/ rainy-day/ などのページは、リポジトリには置かず、公開のたびに Actions が自動で作ります。

公開URLになるフォルダは、フォルダ名を変えると検索結果・シェアされたURLが切れるため移動しないでください。

## リポジトリと公開URLの対応

リポジトリは2つあり、公開されるURLが異なります。

### A. `odekakenavi/odekakenavi.github.io`（ルート用・手動管理）

GitHub Pages が `https://odekakenavi.github.io/` として公開します。自動生成の対象外で、置いたファイルがそのまま公開されます。

```
odekakenavi.github.io（リポジトリ）      公開URL
├─ index.html                           https://odekakenavi.github.io/              転送ページ（サイト名用・消さない）
├─ robots.txt                           https://odekakenavi.github.io/robots.txt    Googleが読む唯一の robots.txt
└─ sitemap.xml                          https://odekakenavi.github.io/sitemap.xml   ルートURLのみ
```

### B. `odekakenavi/odekake-navi`（アプリ本体・GitHub Actionsで自動公開）

`tools/build-public.js` が `_public/` に組み立て、`https://odekakenavi.github.io/odekake-navi/` として公開します。

```
odekake-navi（リポジトリ）                公開URL（/odekake-navi/ 以下）
├─ index.html                           /                          アプリ本体
├─ data/                                /data/
├─ photo/                               /img/                      （photo/spots/ → /img/spots/）
├─ omikuji/                             /omikuji/
├─ site/
│   ├─ root-files/ の中身                / 直下                      robots.txt・sitemap.xml（ひな形）・404.html・
│   │                                                               manifest・画像・検索エンジン認証ファイルなど
│   ├─ area/ の中身                      / 直下                      chiba/ など（フォルダのみ）
│   ├─ feature/ の中身                   / 直下                      purpose/ free/ など（フォルダのみ）
│   ├─ event/ season/ age/               /event/ /season/ /age/
│   └─ img/spots/                       公開されない               旧い画像置き場（足りない分だけ補完）
├─ tools/ backend/ docs/ .github/       公開されない
└─ _public/                             Actions が毎回作る一時フォルダ（コミットしない）
```

- `site/` 直下に上記以外のフォルダを置くと、公開の組み立てでエラーになります（公開されません）。
- Google が読む `robots.txt` は A の1つだけです。B の `site/root-files/robots.txt` は `/odekake-navi/robots.txt` として公開されますが、クローラーには読まれません。
- 検索結果のサイト名は、ルート（A の `index.html`）と、B の `index.html` に入れた WebSite データ（name: おでかけナビ、url: `https://odekakenavi.github.io/`）で決まります。反映には数日〜数週間かかります。

## 公開の流れ（自動）

main に push すると GitHub Actions（`.github/workflows/pages.yml`）が次を自動で行います。

1. `tools/check-site.js` … データの自動チェック（JSONの破損・slug重複・緯度経度・URLの形など）。エラーなら**公開せず止まる**（いまのサイトはそのまま）
2. `tools/build-public.js` … 公開用の形（_public/）を組み立て（ルートの `index.html`・`data/`・`photo/`・`omikuji/` と、`site/` の中の決められたフォルダを配置。`omikuji/` はこのスクリプトに入っていないと公開されません）
3. `tools/refresh-static-pages.js` … 施設・地域・季節・エリア特集ページと sitemap.xml を、いまの data/spots.json から自動で作り直す（目的別 /purpose/…・雨の日・無料・赤ちゃん向けの特集ページは `tools/build-feature-pages.js` が作る）
4. `tools/check-site.js --public _public` … sitemapとページの対応・noindex・canonical・リンク切れを最終確認

→ 施設データ（data/spots.json）を更新するだけで、静的ページもsitemapも自動で最新になります。生成したページをリポジトリにアップする必要はありません。
結果は GitHub の「Actions」タブ → 最新の実行 → Summary で確認できます（⚠注意は公開を止めず一覧表示のみ）。

手元で同じチェックをする場合：
```
node tools/check-site.js
node tools/build-public.js --out _public && node tools/refresh-static-pages.js --public _public && node tools/check-site.js --public _public
```

## 静的ページの共通部分（ヘッダー・予約リンク・共有URL）

**共通ヘッダー（`tools/site-header.js`）**

- 施設・地域・季節・エリア・イベント・年末年始・目的別などの静的ページは、すべてアプリ本体と同じロゴ付きヘッダーを使います（左に☰メニュー、右に×＝トップへ戻る、🔗共有）。
- ☰メニューの中身は静的ページへの普通のリンクです（都道府県・エリア特集・目的・季節/条件・イベント）。リンクを増やすときは `SITE_HEADER_LINKS`、イベントを増やすときは `EVENT_NAV` を編集します。ヘッダーの見た目を直すときも `site-header.js` だけです。
- イベントの並び順（特集ページ上部の切り替えチップと☰メニュー）は `EVENT_NAV` で決まります。アプリのハンバーガーメニューと同じく、1月ごろのイベント（いちご狩り）から季節順です。
- `build-static-pages.js` / `build-area-pages.js` / `build-event-pages.js` / `build-holiday-pages.js` / `build-feature-pages.js` は `site-header.js` を読み込みます。**同じ `tools/` に置いてください**（欠けるとページ生成が止まります）。
- 公開URLのベース（`/odekake-navi/`）は `site-header.js` の先頭の `BASE` です。

**予約リンクのアフィリエイト変換**

- 静的な施設ページの「予約情報」は、アソビュー!・じゃらんのURLをバリューコマース経由に変換して出します（`build-static-pages.js` の `VC_SID` / `VC_PIDS`）。値は `index.html` 側のもの（`VC_SID` / `VC_PID`）と**必ずそろえてください**。
- `data/spots.json` の `bookingLinks` には、変換前の素のURLを入れます（バリューコマースのURLを直接入れない）。
- リンクには `rel="sponsored nofollow noopener"` と `[PR]` の注記を付けています。

**共有URLの動き**

- 施設ページ（`/chiba/sodegaura/tokyo-doitsumura/` など）を人が開くと、アプリの `?spot=施設名`（トップからたどったときと同じ詳細画面）に自動で切り替わります。
- 検索エンジンやSNS・LINEのプレビュー用のボットには、これまで通り静的HTMLを見せます（検索結果・リンクプレビュー用）。
- 静的HTMLのまま確認したいときは、URLの末尾に `?static=1` を付けます。
- 地域・エリア・特集ページは切り替えません。

## 新春おでかけおみくじ（omikuji/）

毎年、年末年始だけ出る企画です。日付で自動的に切り替わるので、年が変わっても作り直す必要はありません（日本時間で判定）。

**期間**

| 期間 | 状態 |
|---|---|
| 12/26〜12/31 | 予告。☰メニューとトップ・特集ページのバナーに「1月1日から引けます」と出す（引けない） |
| 1/1〜成人の日（1月の第2月曜） | 引ける。トップにポップアップ、バナー、☰メニューの項目が出る |
| それ以外 | 何も出さない。おみくじのページを開くと「期間限定です」と表示 |

**引き方・保存**

- 1年に1回ずつ引けます。「みんな」の分に加えて、「うちの子設定」で登録した子ども（最大10人）ごとに1回ずつ引けます。
- 結果は、その端末のブラウザ（localStorage、キーは `omikuji:` から始まる）だけに保存します。サーバーには送りません。
- 結果の画面には、施設を3つ（`data/spots.json` から）と、ラッキーおでかけ先、共有用の画像（canvas で作成）が出ます。

**出る場所**

| 場所 | 内容 |
|---|---|
| トップ（`index.html`） | 1/1〜：未引きの人にポップアップ（「あとで」を押した日は出さない） |
| トップの特集の並びの先頭 | バナー。`#topFeatureZone` の先頭にある `<div id="omikujiBanner"></div>` に差し込む |
| ☰メニュー（トップ） | 「🌈 みんなのおでかけ」の直下に1行。**❤️ 保存・記録の6個の中には入れない**（常に6個のまま） |
| 特集ページ | ページ先頭のバナー |
| おみくじのページ | ☰はページ内メニュー（トップへ／おでかけまとめ／うちの子設定）、×は前の画面へ |

**組み込み方**

- トップ：`index.html` の末尾に `<script src="omikuji/banner.js" data-popup defer></script>`。
- 特集ページ：各ページに `<script src="/odekake-navi/omikuji/banner.js" defer></script>`。特集ページは `tools/build-*.js` が生成するので、**生成スクリプト側にこの1行が入っている必要があります**。
- ☰メニューの項目は、`banner.js` がトップの `.drawer-minna-wrap`（「みんなのおでかけ」の行）の直後に挿入します。トップ側でこのクラス名を変えると、メニューに出なくなります。
- `?summary=1`（おでかけまとめ）と `?kids=1`（うちの子設定）をトップに付けると、該当の画面が自動で開きます（おみくじのページの☰から使っています）。

**動作確認（期間外でも見られます）**

- トップや特集ページの末尾に `?date=2026-12-28`（予告）や `?date=2027-01-01`（引ける）を付けると、その日として表示されます。
- おみくじのページ：`/odekake-navi/omikuji/?date=2027-01-01`。この確認用の記録は本番の記録とは別に保存されます。やり直したいときは `&reset=1` を付けます。
- 反映が見えないときは、ホーム画面アプリではなくブラウザのシークレットタブで開いてください（古い表示が残ることがあります）。

## 電車の所要時間（概算）

カードに出る「電車で（目安）」は、時刻表ではなく概算です。

**計算の流れ**（`index.html` の `deriveTransitMinutes`）

1. 施設に `transitMinutesOverride` があれば、その値をそのまま使います。
2. `data/transit_table.json` があり、その施設の行があれば、出発地に近いターミナル駅3つのうち最短を採用します。
   所要時間 ＝ 出発地→ターミナルの概算（従来式）＋ 表の値（ターミナル→最寄り駅の乗車・乗換＋駅から徒歩/バス）
3. 表が無い・施設が表に無い・出発地が現在地設定と合わないときは、従来の直線距離ベースの式（`estimateTransitMinutes`）に戻ります。

**表の中身**（`data/transit_table.json`）

- ターミナル100駅（東京・神奈川・埼玉・千葉・茨城・栃木・群馬の主要駅と、甲府・河口湖・熱海・三島・軽井沢）から各施設までの分数です。`hubs` が駅の一覧、`t` が施設の `slug` ごとの配列（0は到達不可）です。
- 駅データ.jp の路線グラフを最短経路で解いています。乗換は1回6分、ターミナルでの待ちは5分を加算します。
- 施設の最寄り駅は `access` の「駅名」と「徒歩○分／バス○分」から読み取ります。バスの記載がある場合は、バス時間＋待ち5分を加えます。
- 最寄り駅が読み取れない施設（バス停・高速ICのみの記載など）は表に入らず、従来式で計算されます。

**限界**

- 無料版の駅データには新幹線の駅が入っていません。軽井沢・那須塩原・熱海など新幹線が便利な場所は、在来線の経路で出るため長めになります。
- 特急・急行の停車駅や本数、時間帯による違いは反映されません。速度は路線種別ごとの値（`SPEED`）で、ハブ間の実際の所要時間と見比べて校正しています。中距離でおおむね±15%、短距離はやや短め、特急区間は長めに出ます。
- 個別に直したい施設は、`transitMinutesOverride` に分数を入れてください。

## AI検索・クローラー対応

ChatGPT検索（OAI-SearchBot）などのAI検索や、Bingに見つけてもらうための設定です。

**robots.txt（置き場所に注意）**

- このサイトのURLは `/odekake-navi/` 配下（GitHub Pagesのプロジェクトページ）のため、このリポジトリの `robots.txt` はクローラーに読まれません。
- 実際に効くのは、別リポジトリ `odekakenavi/odekakenavi.github.io` のルートに置いた `robots.txt` です（`https://odekakenavi.github.io/robots.txt` で表示できることを確認済み）。
- robots.txt を変更するときは **そちらのリポジトリを編集**し、このリポジトリのファイルとも内容を揃えます。
- `odekakenavi.github.io` リポジトリには `robots.txt`・`index.html`・`sitemap.xml` の3つを置きます（役割は下の「リポジトリと公開URLの対応」を参照）。
  - `index.html` は、検索結果のサイト名を「おでかけナビ」にするための転送ページです（WebSite の構造化データ入り）。**消さないでください**。
  - ルート側の `robots.txt` にだけ、`Sitemap: https://odekakenavi.github.io/sitemap.xml` の行があります（このリポジトリのものは `/odekake-navi/sitemap.xml` のみ）。それ以外の内容は揃えます。
- OAI-SearchBot・ChatGPT-User・GPTBot・PerplexityBot・Claude系などは `Allow: /` で許可しています。

**sitemap.xml**

- Google Search Console と Bing Webmaster Tools に登録済みです。
- `/odekake-navi/sitemap.xml` は公開の流れ（自動）で毎回作り直されます。リポジトリ内の `site/root-files/sitemap.xml` は元のひな形なので、日付は変わりません（正常）。
- ルートの `https://odekakenavi.github.io/sitemap.xml` は、ルートURL（`https://odekakenavi.github.io/`）だけを載せた別ファイルで、`odekakenavi.github.io` リポジトリで手動管理します（自動生成ではありません）。
- Search Console には、`/odekake-navi/sitemap.xml` と、ルートの `sitemap.xml` の両方を送信します。

**IndexNow（Bingへの更新通知）**

- キーファイル `adea0d8fbd70cf174a740d6ee8694a4a.txt` を使います（**消さない・名前を変えない**）。置き場所は `site/root-files/` です。公開URLは `https://odekakenavi.github.io/odekake-navi/adea0d8fbd70cf174a740d6ee8694a4a.txt` です。
- キーファイルを `/odekake-navi/` 配下に置いているため、通知できるのは `/odekake-navi/` 以下のURLだけです。
- ページを追加・更新したときは、次のURLをブラウザで開くと1ページずつ通知できます。

```
https://api.indexnow.org/indexnow?url=<通知するURL>&key=adea0d8fbd70cf174a740d6ee8694a4a&keyLocation=https://odekakenavi.github.io/odekake-navi/adea0d8fbd70cf174a740d6ee8694a4a.txt
```

- 200または202が返れば受付済みです。
- キーは公開される前提の文字列で、秘密情報ではありません。
- リポジトリ直下に置いても公開されません。`tools/build-public.js` は、`site/root-files/` の中身だけを公開のルート直下に配置します（robots.txt などと同じ扱い）。

## 更新の流れ（PCで作業するとき）

リポジトリ直下で実行します。

```
node tools/check-data-blocks.js index.html
node tools/merge-event-data.js data/spots.json data/event-data.json
node tools/build-area-pages.js --index index.html --spots data/spots.json --sitemap sitemap.xml --out _build_area
```

各スクリプトの詳しい使い方・オプションは、ファイル先頭のコメントを見てください。

### 電車の所要時間表を作り直すとき

施設の追加・最寄り駅（`access`）の変更をしたあと、または駅データを更新したときに実行します。

```
python3 tools/build_transit_table.py --data-dir <駅データのフォルダ> --spots data/spots.json --out data/transit_table.json
```

- `<駅データのフォルダ>` には、[駅データ.jp](https://ekidata.jp/) の `station*.csv`・`line*.csv`・`join*.csv`（あれば `company*.csv`）を入れます。CSVはリポジトリに入れず、手元に置いてください（利用規約は駅データ.jp で確認）。
- 実行の最後に「ハブ ○○ / 100」「表あり ○○ 件」と、駅データに一致しなかった駅名が表示されます。一致しなかった駅名は `spots.json` の `access` の表記ゆれ・誤記の可能性があります。
- 校正用に、ターミナル駅どうしの所要時間を見たいときは `--hub-matrix hub_matrix.json` を付けます。

## ライセンス

All rights reserved（詳細は `LICENSE`）。
