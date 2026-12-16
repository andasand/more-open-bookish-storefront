import datetime as dt
import unittest
from publish_news import parse_feed

class FeedTests(unittest.TestCase):
    def setUp(self):
        self.now = dt.datetime(2026, 12, 15, 12, tzinfo=dt.timezone.utc)
    def feed(self, items):
        return ("<rss><channel>" + items + "</channel></rss>").encode()
    def item(self, link="https://example.org/story", date="Tue, 15 Dec 2026 10:00:00 GMT", title="An open community"):
        return f"<item><title>{title}</title><link>{link}</link><pubDate>{date}</pubDate></item>"
    def parse(self, data):
        return parse_feed(data, "Example", "example.org", self.now)
    def test_accepts_dated_story_and_deduplicates(self):
        result = self.parse(self.feed(self.item() * 3))
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0]["source"], "Example")
    def test_rejects_foreign_and_unsafe_links(self):
        self.assertEqual(self.parse(self.feed(self.item("https://example.org.evil.com/x") + self.item("http://example.org/x") + self.item("javascript:alert(1)"))), [])
    def test_rejects_old_future_and_missing_dates(self):
        self.assertEqual(self.parse(self.feed(self.item(date="Tue, 01 Dec 2020 10:00:00 GMT") + self.item(date="Tue, 22 Dec 2026 10:00:00 GMT") + self.item(date=""))), [])
    def test_limits_excerpt_and_source_count(self):
        result = self.parse(self.feed("".join(self.item(link=f"https://example.org/{i}", title=" ".join(["word"]*20)) for i in range(5))))
        self.assertEqual(len(result), 2)
        self.assertLessEqual(len(result[0]["title"].split()), 11)
    def test_reads_atom_dates(self):
        data=b'<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Open ideas</title><link href="https://example.org/atom"/><updated>2026-12-15T10:00:00Z</updated></entry></feed>'
        self.assertEqual(len(self.parse(data)), 1)
if __name__ == "__main__":
    unittest.main()
