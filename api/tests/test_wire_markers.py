"""Header markers echoed by the model are cleaned from the saved reply."""
from app.routers.chat_v3 import _strip_wire_markers


def test_next_marker_becomes_plain_vietnamese():
    out = _strip_wire_markers("Trust3 cần xử lý.\n\n[NEXT] là lập dàn ý phân tích; trước hết cần xử lý Trust3.")
    assert "[NEXT]" not in out
    assert "Bước tiếp theo là lập dàn ý phân tích" in out


def test_next_marker_with_colon():
    out = _strip_wire_markers("Đã xong phần này.\n[NEXT]: Lập dàn ý phân tích")
    assert out.endswith("Bước tiếp theo: Lập dàn ý phân tích")


def test_project_state_line_is_dropped():
    out = _strip_wire_markers("[PROJECT STATE] focus=M4 | M1:done\nKết quả đã sẵn sàng.")
    assert out == "Kết quả đã sẵn sàng."


def test_clean_reply_is_untouched():
    text = "Hệ số tải của Trust3 là 0,602 — dưới ngưỡng 0,708."
    assert _strip_wire_markers(text) is text


def test_english_reply():
    assert _strip_wire_markers("Done.\n[NEXT] build the outline") == "Done.\nNext step: build the outline"
