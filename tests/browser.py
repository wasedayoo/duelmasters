"""Run with Python and Playwright Chromium from the project directory."""
from pathlib import Path
import tempfile
from playwright.sync_api import sync_playwright


def exercise(page):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(3500)
    page.goto((Path(__file__).resolve().parents[1] / 'index.html').as_uri())

    def board():
        return page.evaluate("historyLog.state")

    def zone(name):
        return page.locator(f'[data-zone="{name}"]')

    def card(name, index=0):
        return zone(name).locator('.card').nth(index)

    def button(title):
        page.get_by_role("button", name=title, exact=True).last.click()

    initial = board()
    assert len(initial["deck"]) == 30
    assert len(initial["hand"]) == 5 and len(initial["shield"]) == 5
    assert zone('shield').locator('strong').count() == 0
    assert zone('shield').locator('.cardBack').count() == 5
    assert zone('deck').locator('.cardBack').count() == 1
    assert zone('hand').locator('strong').count() == 5
    test_zone_controls(page)
    assert board() == initial
    test_multicolor_mana(page)
    assert board() == initial
    test_automatic_ex_life(page)
    assert board() == initial
    card("hand").drag_to(card("shield"))
    button("表向きで置く")
    card("hand").click()
    card("shield").click()
    button("裏向きで置く")
    layered = board()
    group = layered["shield"][0]["cards"]
    assert [c["down"] for c in group] == [True, False, True]
    zone("shield").locator(".badge").click()
    page.locator(".list button").nth(2).click()
    zone("grave").click()
    one = board()
    assert one["grave"][0]["cards"][0] == group[1]
    assert one["shield"][0]["cards"] == [group[0], group[2]]
    page.click("#undo")
    assert board() == layered
    page.click("#redo")
    assert board() == one
    card("shield").drag_to(zone("hand"))
    assert len(board()["shield"]) == 4
    assert [p["cards"][0]["id"] for p in board()["hand"][-2:]] == [group[0]["id"], group[2]["id"]]
    page.keyboard.press("Control+z")
    assert board() == one
    page.click("#shuffle")
    shuffled = board()
    page.click("#undo")
    assert board() == one
    page.keyboard.press("Control+Shift+z")
    assert board() == shuffled
    card("hand").click()
    card("deck").click()
    button("加えてシャッフル")
    assert len(board()["deck"]) == 31
    page.click("#undo")
    assert board() == shuffled
    page.click("#deal")
    button("キャンセル")
    assert board() == shuffled
    page.click("#deal")
    button("配り直す")
    dealt = board()
    assert [len(dealt[k]) for k in ["deck", "hand", "shield", "grave"]] == [30, 5, 5, 0]
    page.click("#undo")
    assert board() == shuffled
    page.click("#redo")
    assert board() == dealt
    card("hand").drag_to(zone("mana"))
    card("mana").dblclick()
    assert board()["mana"][0]["tapped"]
    card("mana").dblclick()
    assert not board()["mana"][0]["tapped"]
    card("mana").click()
    button("タップ")
    card("mana").click()
    button("裏返す")
    assert board()["mana"][0]["tapped"] and board()["mana"][0]["cards"][0]["down"]
    card("hand").drag_to(zone("battle"))
    card("battle").click()
    card("battle").click()
    assert board()["battle"][0]["tapped"]
    card("battle").dblclick()
    assert not board()["battle"][0]["tapped"]
    card("battle").click()
    button("封印する")
    assert board()["battle"][0]["cards"][0]["down"]
    page.click("#take")
    page.click("#all")
    button("移動する")
    assert len(board()["temp"]) == 29 and page.is_disabled("#draw")
    page.click("#undo")
    page.click("#draw")
    assert page.is_disabled("#redo")
    test_images(page)
    test_text_and_moves(page)
    test_import(page)
    assert not errors, errors


def test_multicolor_mana(page):
    mana = page.locator('[data-zone="mana"]')
    untap = mana.get_by_role('button', name='全てアンタップ')
    hand = page.locator('[data-zone="hand"] .card').first
    assert untap.is_disabled()
    original = page.evaluate("""() => historyLog.state.hand.slice(0,2).map(({cards},i)=>{
        const info = metadata[cards[0].id];
        const old = info.colors;
        info.colors = i ? ['光','水','闇','火','自然'] : ['水','火'];
        return old;
    })""")
    hand.drag_to(mana)
    hand.drag_to(mana)
    assert mana.locator('.tapped').count() == 2
    assert mana.locator('.manaCount b').inner_text() == '0'
    for mode in ['normal','compact']:
        page.select_option('#manaMode', mode)
        bands = mana.locator('.manaColors')
        assert bands.first.is_visible() and bands.last.is_visible()
        assert bands.first.locator('b').all_text_contents() == ['水','火']
        assert bands.last.locator('b').all_text_contents() == ['光','水','闇','火','自然']
        assert bands.last.evaluate("""el=>new Set([...el.children].map(b=>getComputedStyle(b).backgroundColor)).size""") == 5
    mana.locator('.card').first.click()
    page.get_by_role('button', name='裏返す', exact=True).click()
    assert not mana.locator('.card').first.locator('.manaColors').count()
    assert '水、火' not in mana.locator('.card').first.get_attribute('aria-label')
    before = page.evaluate('historyLog.state')
    untap.click()
    assert untap.is_disabled() and mana.locator('.manaCount b').inner_text() == '2'
    assert mana.locator('.manaName').first.inner_text() == '裏向き'
    page.click('#undo')
    assert page.evaluate('historyLog.state') == before
    for _ in range(3):
        page.click('#undo')
    page.select_option('#manaMode', 'auto')
    page.evaluate("""colors=>colors.forEach((v,i)=>metadata[historyLog.state.hand[i].cards[0].id].colors=v)""", original)
    page.evaluate('render()')


def test_automatic_ex_life(page):
    def first(zone):
        return page.locator(f'[data-zone="{zone}"] .card').first

    def board():
        return page.evaluate('historyLog.state')

    before = board()
    hand_id = before['hand'][0]['cards'][0]['id']
    saved = page.evaluate("id=>metadata[id].text", hand_id)
    for count, text in [(1, '■ＥＸライフ（説明）'), (2, '■エクストラEXライフ')]:
        page.evaluate("([id,text])=>metadata[id].text=text", [hand_id, text])
        first('hand').drag_to(page.locator('[data-zone="battle"]'))
        after = board()
        assert after['deck'] == before['deck'][count:]
        assert after['shield'][5:] == before['deck'][:count]
        assert page.locator('[data-zone="shield"] [data-life]').count() == count
        assert not page.locator('[data-zone="shield"] [data-life] .paper').count()
        if count == 2:
            assert page.locator('[data-zone="battle"] .lifeBadge').inner_text() == 'EX 1・2'
            first('battle').hover()
            assert page.locator('.lifeMatch').count() == 3
            first('battle').click()
            page.get_by_text('EX 1・2 設定', exact=True).click()
            assert page.locator('.lifeOptions .linked').count() == 2
            page.get_by_text('EX 1 を外す', exact=True).click()
            assert board()['extraLife'] == after['extraLife'][1:]
            page.click('#undo')
        page.click('#undo')
        assert board() == before
        page.click('#redo')
        assert board() == after
        page.click('#undo')
    page.evaluate("([id,text])=>metadata[id].text=text", [hand_id, saved])


def test_zone_controls(page):
    def zone(name):
        return page.locator(f'[data-zone="{name}"]')

    def click(text):
        page.get_by_role('button', name=text, exact=True).click()

    for n in range(1, 6):
        page.click('#take')
        click(f'{n}枚')
        assert zone('temp').locator('.piece').count() == n
        assert page.evaluate('historyLog.state.deck.length') == 30 - n
        page.click('#undo')
    page.click('#take')
    page.fill('#amount', '31')
    page.press('#amount', 'Enter')
    assert page.inner_text('#error') and page.evaluate('historyLog.state.deck.length') == 30
    page.fill('#amount', '27')
    page.press('#amount', 'Enter')
    assert zone('temp').locator('.piece').count() == 27
    page.click('#take')
    assert page.locator('#quickTake button:disabled').count() == 2
    page.click('#close')
    page.click('#undo')
    page.click('#take')
    page.fill('#amount', '15')
    page.select_option('#destination', 'mana')
    click('移動する')
    assert zone('mana').locator('.compact .piece').count() == 15
    assert zone('mana').locator('.cards').evaluate('el=>el.scrollWidth===el.clientWidth')
    mana = zone('mana').locator('.card').first
    mana.dblclick()
    assert zone('mana').locator('.tapped .manaState svg').count() == 1
    assert zone('mana').locator('.manaCount b').inner_text() == '14'
    mana.click()
    click('裏返す')
    assert mana.locator('.manaName').inner_text() == '裏向き'
    assert mana.locator('.manaCost').inner_text() == '?'
    page.select_option('#manaMode', 'normal')
    assert not mana.locator('.manaSummary').is_visible()
    page.select_option('#manaMode', 'compact')
    mana.drag_to(zone('hand'))
    assert zone('mana').locator('.piece').count() == 14
    page.select_option('#manaMode', 'auto')
    for _ in range(4):
        page.click('#undo')
    zone('hand').locator('.card').first.drag_to(zone('battle'))
    zone('battle').locator('.card').first.click()
    click('EXライフ')
    click('山札の上から1枚追加')
    assert page.locator('[data-life="1"]').count() == 2
    assert zone('shield').locator('.card').count() == 6
    assert '裏向き' in zone('shield').locator('.card').last.get_attribute('aria-label')
    zone('shield').locator('.card').last.hover()
    assert page.locator('.lifeMatch').count() == 2
    zone('shield').locator('.card').last.drag_to(zone('grave'))
    assert page.locator('[data-life]').count() == 0
    page.click('#undo')
    assert page.locator('[data-life]').count() == 2
    page.click('#undo')
    zone('shield').locator('.card').first.click()
    click('EXライフ')
    click('目印だけ付ける')
    assert page.locator('[data-life]').count() == 1
    zone('shield').locator('.card').first.click()
    click('EX 1 設定')
    page.locator('.lifeOptions button').first.click()
    assert page.locator('[data-life]').count() == 2
    zone('battle').locator('.card').first.click()
    click('EX 1 設定')
    click('目印を外す')
    assert not page.locator('[data-life]').count()
    for _ in range(4):
        page.click('#undo')


def test_images(page):
    # A screenshot of an original sample card serves as a local image fixture.
    fixture = page.locator('[data-zone="hand"] .card').first.screenshot()
    page.click("#custom")
    page.fill("#names", "\n".join(["テスト"] * 40))
    page.get_by_text("このデッキで開始").click()
    original = page.evaluate("historyLog.state")
    page.click("#images")
    assert page.locator(".imageRow").count() == 1
    file = {"name": "テスト.png", "mimeType": "image/png", "buffer": fixture}
    page.set_input_files("#batch", [file, {**file, "name": "不一致.png"}])
    page.wait_for_selector(".imageRow img")
    assert "不一致" in page.inner_text("#error")
    page.get_by_text("完了").click()
    assert page.evaluate("historyLog.state") == original
    assert page.locator('[data-zone="hand"] img').count() == 5
    assert page.locator('[data-zone="deck"] img, [data-zone="shield"] img').count() == 0
    page.locator('[data-zone="hand"] .card').first.click()
    page.get_by_text("拡大").click()
    assert page.locator(".preview img").evaluate("img => img.naturalWidth > 0")
    page.click("#close")
    page.keyboard.press("Escape")
    page.locator('[data-zone="shield"] .card').first.click()
    page.get_by_text("裏返す").click()
    assert page.locator('[data-zone="shield"] img').count() == 1
    page.click("#undo")
    assert page.locator('[data-zone="shield"] img').count() == 0
    page.click("#images")
    page.get_by_text("外す").click()
    assert page.locator("main img").count() == 0
    page.set_input_files(".imageRow input", {**file, "name": "photo.png"})
    page.wait_for_selector(".imageRow img")
    page.get_by_text("完了").click()
    assert page.locator('[data-zone="hand"] img').count() == 5
    # Switching away and back (or reloading) restores saved images from IndexedDB; symbol filenames match in folder mode.
    page.click("#custom")
    page.fill("#names", "20× 支配の精霊ペルフェクト / ギャラクシー・チャージャー\n20× 「正義星帝」 <ライオネル.Star>")
    page.get_by_text("このデッキで開始").click()
    assert page.locator("main img").count() == 0
    page.click("#images")
    with tempfile.TemporaryDirectory() as folder:
        root = Path(folder)
        (root / "支配の精霊ペルフェクト_ギャラクシー・チャージャー.png").write_bytes(fixture)
        (root / "「正義星帝」 _ライオネル.star_.png").write_bytes(fixture)
        (root / ".DS_Store").write_bytes(b"ignore")
        (root / "別デッキのカード.png").write_bytes(fixture)
        page.set_input_files("#folder", folder)
        page.wait_for_function("() => document.querySelectorAll('.imageRow img').length === 2")
    assert not page.inner_text("#error")
    assert "スキップ" in page.inner_text("#imageStatus")
    page.get_by_text("完了").click()
    assert page.locator('[data-zone="hand"] img').count() == 5
    page.reload()
    page.click("#custom")
    page.fill("#names", "40× テスト")
    page.get_by_text("このデッキで開始").click()
    page.wait_for_function("() => document.querySelectorAll('[data-zone=\"hand\"] img').length === 5")
    page.click("#images")
    page.click("#clearSaved")
    page.wait_for_function("() => !document.querySelectorAll('.imageRow img').length")
    page.get_by_text("完了").click()
    assert page.locator("main img").count() == 0


def test_text_and_moves(page):
    def zone(name):
        return page.locator(f'[data-zone="{name}"]')

    def card(name, index=0):
        return zone(name).locator('.card').nth(index)

    def ids(name):
        return page.evaluate("z=>historyLog.state[z].map(g=>g.cards[0].id)", name)

    page.click('#custom')
    page.fill('#names', '40× サンプル\t最初の効果')
    page.get_by_text('このデッキで開始').click()
    card('hand').hover()
    page.wait_for_selector('#peek p')
    assert page.inner_text('#peek p') == '最初の効果'
    card('hand').click()
    page.get_by_text('詳細', exact=True).click()
    page.get_by_text('テキストを編集').click()
    page.fill('#cardText', '<b>変更</b>\nテスト')
    page.get_by_text('保存', exact=True).click()
    assert card('hand', 1).locator('.excerpt').text_content() == '<b>変更</b>\nテスト'
    assert not zone('shield').locator('.paper').count()
    card('shield').hover()
    assert page.locator('#peek').is_hidden()
    hand = ids('hand')
    card('hand').drag_to(card('hand', 3))
    assert ids('hand')[3] == hand[0]
    card('hand').drag_to(zone('grave'))
    page.click('#browse')
    page.locator('.list button').first.drag_to(zone('mana'))
    assert len(ids('mana')) == 1 and not ids('grave')
    card('hand').drag_to(card('shield'))
    page.get_by_text('表向きで置く', exact=True).click()
    page.click('.badge')
    page.locator('.list button').nth(1).drag_to(zone('grave'))
    assert len(ids('grave')) == 1
    page.click('#take')
    page.fill('#amount', '5')
    page.get_by_text('移動する', exact=True).click()
    temp = ids('temp')
    page.click('#multi')
    card('temp', 3).click()
    card('temp', 1).click()
    card('deck').click()
    page.get_by_text('一番下', exact=True).click()
    assert ids('deck')[-2:] == [temp[3], temp[1]]
    page.click('#undo')
    assert ids('temp') == temp
    # Grave multi-selection and full-deck search + multi-selection.
    card('temp', 0).drag_to(zone('grave'))
    card('temp', 0).drag_to(zone('grave'))
    grave_now = ids('grave')
    assert len(grave_now) == 3
    page.click('#browse')
    page.locator('.list button').nth(0).click()
    page.locator('.list button').nth(2).click()
    assert page.locator('#quickDest').is_visible()
    page.locator('#quickDest').get_by_role('button', name='手札', exact=True).click()
    assert ids('hand')[-2:] == [grave_now[2], grave_now[0]]
    assert ids('grave') == [grave_now[1]]
    page.click('#undo')
    assert ids('grave') == grave_now

    deck_before = ids('deck')
    page.click('#browseDeck')
    assert page.locator('.list button').count() == len(deck_before)
    assert '裏向き' not in page.inner_text('.list')
    page.check('#shuffleAfter')
    page.locator('.list button').nth(10).click()
    page.locator('.list button').nth(3).click()
    zone('mana').click()
    assert ids('mana')[-2:] == [deck_before[10], deck_before[3]]
    assert len(ids('deck')) == len(deck_before) - 2
    page.click('#undo')
    assert ids('deck') == deck_before

    page.click('#browseDeck')
    page.locator('.list button').nth(7).click()
    page.locator('#quickDest').get_by_role('button', name='山札の上下', exact=True).click()
    page.get_by_text('シャッフルして一番上', exact=True).click()
    assert ids('deck')[0] == deck_before[7]
    page.click('#undo')
    assert ids('deck') == deck_before
    temp = ids('temp')

    page.click('#loadUrl')
    page.fill('#recipe', 'https://example.com/')
    page.get_by_text('読み込む', exact=True).click()
    assert page.inner_text('#error') and ids('temp') == temp
    page.click('#close')


def test_import(page):
    url = ("https://gachi-matome.com/deckrecipe-detail-dm/"
           "?tcgrevo_deck_maker_deck_id=b508d57d-a7f0-4f05-8d16-2a307a580984")
    deck = {"fields": {
        "publish_status": {"stringValue": "public"},
        "deleted_at": {"nullValue": None},
        "name": {"stringValue": "テストデッキ"},
        "main_cards": {"arrayValue": {"values": [
            {"mapValue": {"fields": {"main_card_id": {"integerValue": str(i % 2 + 1)}}}}
            for i in range(40)
        ]}}
    }}
    cards = [{"main_card_id": i, "name": "星" + str(i), "card_text": "効果の確認",
              "is_light": True, "is_nature": True}
             for i in (2, 1)]
    page.route("https://firestore.googleapis.com/**", lambda route: route.fulfill(json=deck))
    page.route("https://*.cloudfront.net/**", lambda route: route.fulfill(json=cards))
    before = page.evaluate("historyLog.state")
    page.click("#loadUrl")
    page.fill("#recipe", url)
    page.press("#recipe", "Enter")
    page.wait_for_selector("#review button")
    assert page.locator("#review li").count() == 2
    assert page.evaluate("historyLog.state") == before
    page.click("#review button")
    assert page.inner_text("#deckName") == "テストデッキ"
    assert page.locator('[data-zone="hand"] .excerpt').all_text_contents() == ["効果の確認"] * 5
    assert not page.locator('[data-zone="deck"] .paper, [data-zone="shield"] .paper').count()
    page.locator('[data-zone="hand"] .card').first.drag_to(page.locator('[data-zone="mana"]'))
    assert page.locator('[data-zone="mana"] .tapped .manaColors b').all_text_contents() == ['光','自然']
    page.click('#undo')

    # Saved decks: auto-saved history, switching back with edited text preserved, renaming, reload restore, and deletion.
    page.click("#savedDecks")
    assert page.locator(".deckRow").count() >= 2
    page.fill("#deckFilter", "サンプル")
    assert page.locator(".deckRow").count() == 1
    page.locator(".deckRow").first.get_by_role("button", name="使う", exact=True).click()
    assert page.locator('[data-zone="hand"] .excerpt').first.text_content() == "<b>変更</b>\nテスト"
    page.click("#savedDecks")
    page.locator(".deckRow.current").get_by_role("button", name="名前変更", exact=True).click()
    page.fill(".renameInput", "お気に入り調整版")
    page.locator(".deckRow.current").get_by_role("button", name="保存", exact=True).click()
    assert page.inner_text("#deckName") == "お気に入り調整版"
    page.get_by_role("button", name="閉じる", exact=True).last.click()
    page.reload()
    assert page.inner_text("#deckName") == "お気に入り調整版"
    assert page.locator('[data-zone="hand"] .excerpt').first.text_content() == "<b>変更</b>\nテスト"
    page.click("#savedDecks")
    before_count = page.locator(".deckRow").count()
    page.locator(".deckRow.current").get_by_role("button", name="削除", exact=True).click()
    assert page.locator(".deckRow").count() == before_count - 1
    page.get_by_role("button", name="閉じる", exact=True).last.click()

    # Advance format E2E: Zeron 4 rites -> Bantan + double-tap, GR summon + rule return to bottom of GR, Hyperspatial flip.
    page.click("#custom")
    page.fill("#manualTitle", "零龍GRテスト")
    page.fill("#names", "40× 闇のカード")
    page.locator("#advanceBox summary").click()
    page.check("#useZeron")
    page.fill("#grNames", "12× ゴルドンゴルドー")
    page.fill("#spatialNames", "2× 勝利のプリンプリン/唯我独尊ガイアール・オレドラゴン")
    page.get_by_text("このデッキで開始").click()
    assert not page.locator('[data-zone="gr"]').is_hidden()
    assert not page.locator('[data-zone="spatial"]').is_hidden()
    assert page.locator(".zeronBox").count() == 1
    for rite in ("hand", "grave", "destroy", "revive"):
        page.click(f'[data-rite="{rite}"]')
    assert page.locator('[data-boss-card="zeron"]').count() == 1
    page.locator('[data-boss-card="zeron"]').dblclick()
    assert page.evaluate("() => historyLog.state.zeron.tapped") is True
    page.locator('[data-boss-card="zeron"]').dblclick()
    assert page.evaluate("() => historyLog.state.zeron.tapped") is False
    page.click("#grSummon")
    assert page.evaluate("() => historyLog.state.gr.length") == 11
    assert page.evaluate("() => historyLog.state.battle.length") == 1
    page.locator('[data-zone="battle"] .piece[data-index="0"] .card').drag_to(page.locator('[data-zone="grave"]'))
    assert page.evaluate("() => historyLog.state.battle.length") == 0
    assert page.evaluate("() => historyLog.state.grave.length") == 0
    assert page.evaluate("() => historyLog.state.gr.length") == 12
    page.reload()
    assert page.inner_text("#deckName") == "零龍GRテスト"
    assert page.locator(".zeronBox").count() == 1
    assert page.evaluate("() => historyLog.state.gr.length") == 12


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            exercise(browser.new_page(viewport={"width": 1366, "height": 768}))
            print("Browser checks passed.")
        finally:
            browser.close()
