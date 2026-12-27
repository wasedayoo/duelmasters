"""Run with Python and Playwright Chromium from the project directory."""
from pathlib import Path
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
    assert zone('hand').locator('strong').count() == 5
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
    card("mana").click()
    button("タップ")
    card("mana").click()
    button("裏返す")
    assert board()["mana"][0]["tapped"] and board()["mana"][0]["cards"][0]["down"]
    card("hand").drag_to(zone("battle"))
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
    cards = [{"main_card_id": i, "name": "星" + str(i), "card_text": "効果の確認"}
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


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            exercise(browser.new_page(viewport={"width": 1366, "height": 768}))
            print("Browser checks passed.")
        finally:
            browser.close()
