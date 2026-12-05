"""Regression checks for access restrictions versus genuinely broken links."""
from contextlib import redirect_stdout
from io import StringIO
import sys
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

from scripts import check_links


LINKEDIN = "https://www.linkedin.com/in/kalpagunaratna/"


class LinkCheckerTests(unittest.TestCase):
    def check_http_error(self, url, status):
        with patch.object(check_links, "urlopen", side_effect=HTTPError(url, status, "", {}, None)):
            return check_links.remote(url)

    def run_cli(self, result, *args):
        def remote(url):
            return result if url == result[1] else ("PASS", url, 200)

        output = StringIO()
        with patch.object(sys, "argv", ["check_links.py", *args]), \
                patch.object(check_links, "remote", side_effect=remote), redirect_stdout(output):
            try:
                check_links.main()
            except SystemExit as error:
                return error.code, output.getvalue()
        return 0, output.getvalue()

    def test_linkedin_999_is_unverified(self):
        self.assertEqual(self.check_http_error(LINKEDIN, 999), ("UNVERIFIED", LINKEDIN, 999))

    def test_unrelated_host_999_still_fails(self):
        url = "https://example.org/profile"
        self.assertEqual(self.check_http_error(url, 999), ("FAIL", url, 999))

    def test_404_is_broken_even_on_linkedin(self):
        self.assertEqual(self.check_http_error(LINKEDIN, 404), ("FAIL", LINKEDIN, 404))

    def test_strict_mode_still_rejects_unverified_by_default(self):
        code, _ = self.run_cli(("UNVERIFIED", LINKEDIN, 999), "--strict")
        self.assertEqual(code, 1)

    def test_explicit_host_exception_reports_restriction_without_failure(self):
        code, output = self.run_cli(
            ("UNVERIFIED", LINKEDIN, 999), "--strict", "--allow-unverified-host", "www.linkedin.com",
        )
        self.assertEqual(code, 0)
        self.assertIn("UNVERIFIED 999 " + LINKEDIN, output)

    def test_host_exception_never_hides_a_broken_link(self):
        code, _ = self.run_cli(
            ("FAIL", LINKEDIN, 404), "--strict", "--allow-unverified-host", "www.linkedin.com",
        )
        self.assertEqual(code, 1)

    def test_exception_does_not_apply_to_other_hosts(self):
        url = "https://umbc.edu/"
        code, _ = self.run_cli(
            ("UNVERIFIED", url, 403), "--strict", "--allow-unverified-host", "www.linkedin.com",
        )
        self.assertEqual(code, 1)


if __name__ == "__main__":
    unittest.main()
