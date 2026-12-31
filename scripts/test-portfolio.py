"""Smoke-test the public portfolio with Chromium from the repository root."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright, expect

PUBLIC = Path(__file__).resolve().parents[1] / "public"


class StaticFiles(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def test_layout(browser, url, width, height):
    ctx = browser.new_context(viewport=dict(width=width, height=height),
                              reduced_motion="reduce" if width == 320 else "no-preference")
    errors = []
    ctx.on("page", lambda page: page.on("pageerror", lambda error: errors.append(str(error))))
    ctx.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    page = ctx.new_page()
    page.set_default_timeout(6000)
    page.goto(url)
    page.evaluate("document.fonts.ready")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    expect(page.locator("article").first).to_have_id("changeloop")
    page.locator(".bio a[href='#relay']").click()
    expect(page.locator("#relay")).to_be_in_viewport()
    page.locator(".verdict button").first.click()
    expect(page.locator(".feedback")).to_contain_text("Try again")
    page.locator("[data-correct]").click()
    expect(page.locator(".feedback")).to_contain_text("Correct.")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width

    for kind, count, shows_relay, shows_data in [
        ("mobile", 1, True, False), ("ai", 7, True, False),
        ("software", 8, True, True), ("data", 4, False, True),
    ]:
        page.locator(f"[data-filter={kind}]").click()
        expect(page.locator("article:visible")).to_have_count(count)
        assert page.locator("#relay").is_visible() == shows_relay
        assert page.locator("#analytics").is_visible() == shows_data
    page.locator("[data-filter=all]").click()
    page.locator("nav a[href='#technical']").click()
    expect(page.locator(".tech-method")).to_have_count(8)
    page.locator(".tech-method").nth(1).locator("summary").click()
    expect(page.locator(".tech-method").nth(1)).to_have_attribute("open", "")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    # Same hash, hidden card. Following the link must restore the target.
    page.locator(".bio a[href='#relay']").click()
    expect(page.locator("#relay")).to_be_in_viewport()
    with page.expect_popup() as popup:
        page.locator("#relay a[href='relay/']").click()
    demo = popup.value
    demo.locator("#sync").click()
    demo.locator(".choice").nth(1).click()
    demo.locator("#submit").click()
    expect(demo.locator(".hint")).to_be_visible()
    demo.reload()
    expect(demo.locator("#sync")).to_contain_text("1 queued")
    demo.close()

    # New reviewer demos: test actual interactions at each viewport.
    with page.expect_popup() as pop:
        page.locator("#changeloop a[href='changeloop/']").click()
    shift = pop.value
    shift.locator("label[for=k1]").click()
    expect(shift.locator("#s1")).to_be_visible()
    expect(shift.locator("#s1 .metrics")).to_contain_text("480")
    assert shift.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    shift.close()
    with page.expect_popup() as pop:
        page.locator("#groundcheck a[href='groundcheck/']").click()
    lab = pop.value
    expect(lab.locator("#systems tr")).to_have_count(4)
    expect(lab.locator("#stats")).to_contain_text("34 → 5")
    expect(lab.locator("#audit-rows tr")).to_have_count(5)
    lab.locator("#audit-run").select_option("174")
    expect(lab.locator("#audit-rows tr").filter(has_text="Calibrated abstention")).to_contain_text("13 / 216")
    lab.locator("#audit-run").select_option("reverse173")
    expect(lab.locator("#audit-rows tr").filter(has_text="Calibrated abstention")).to_contain_text("7 / 216")
    lab.locator("#audit-run").select_option("173")
    lab.locator("#threshold").press("End")
    expect(lab.locator("#threshold-value")).to_have_text("0.95")
    expect(lab.locator("#threshold-stats")).to_contain_text("calibration", ignore_case=True)
    lab.locator("#scenario").select_option("missing")
    expect(lab.locator("#expected")).to_contain_text("unknown")
    expect(lab.locator("#records")).to_contain_text("No evidence returned")
    lab.locator("#next").click()
    expect(lab.locator("#position")).to_contain_text("2 of 24")
    assert lab.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    lab.close()
    page.locator("#cinepulse .shot").click()
    expect(page.locator("#viewer")).to_be_visible()
    page.locator("#magnify").click()
    page.keyboard.press("Escape")
    page.locator("#analytics summary").click()
    page.locator(".chart button").last.click()
    expect(page.locator("#ranking .rank")).to_have_count(5)
    expect(page.locator("#ranking .rank").first).to_contain_text("%")
    page.locator("#replay").click()
    page.locator("#step").press("End")
    expect(page.locator("#number")).to_have_text("7 of 7")
    page.keyboard.press("Escape")
    page.locator("#budget").press("End")
    expect(page.locator("#result")).to_contain_text("HOT")
    for link in page.locator("[download]").all():
        with page.expect_download() as download:
            link.click()
        assert download.value.path().read_bytes() == (PUBLIC / "Shorya-Mittal.pdf").read_bytes()
    page.goto(url + "?project=relay")
    expect(page.locator("#relay")).to_be_in_viewport()
    assert not errors, errors
    ctx.close()
    print(f"PASS {width}x{height} · filters, review, demo persistence, gallery, chart, replay, score, PDF")


if __name__ == "__main__":
    handler = partial(StaticFiles, directory=str(PUBLIC))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch()
        for w, h in [(1280, 820), (768, 940), (390, 844), (320, 690)]:
            test_layout(browser, f"http://127.0.0.1:{server.server_port}/", w, h)
        browser.close()
        server.shutdown()
