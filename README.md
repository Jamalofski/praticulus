# Praticulus

**Find the right tool, keep your data to yourself.**

Praticulus is a collection of 31 free online tools for developers and makers, organized into 6 focused hubs. Every tool runs entirely in your browser, so your input never leaves your device. No analytics, no third-party trackers, no signup.

🔗 **Live site:** https://praticulus.com

![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)
![100% client-side](https://img.shields.io/badge/100%25-client--side-2563eb)
![No analytics](https://img.shields.io/badge/analytics-none-success)
![GitHub stars](https://img.shields.io/github/stars/jamalofski/praticulus?style=social)

## Why Praticulus

- **Auditable** — the full source is in this repository, so anyone can verify, line by line, that there is no hidden tracking or upload.
- **100% client-side** — your data is processed locally in your browser and is never transferred to a server.
- **Fast and lightweight** — static pages with no heavy framework, holding a Lighthouse 100 budget on every tool.
- **Free, no signup** — every tool is free, with no account, no paywall, and no usage limit.

## Tools

Browse by hub on the site (Developer, Security, Color, Converters, Generators, Text), or jump straight to a tool:

- [Base64 Encoder / Decoder](https://praticulus.com/base64/)
- [Certificate Decoder](https://praticulus.com/cert-decoder/)
- [Color Blender](https://praticulus.com/color-blender/)
- [Color Converter](https://praticulus.com/color-converter/)
- [Color Picker](https://praticulus.com/color-picker/)
- [Contrast Checker](https://praticulus.com/contrast-checker/)
- [Cron Expression Parser](https://praticulus.com/cron-parser/)
- [CSV Viewer & Formatter](https://praticulus.com/csv-viewer/)
- [Diff Checker](https://praticulus.com/diff-checker/)
- [Gradient Generator](https://praticulus.com/gradient-generator/)
- [Hash Generator](https://praticulus.com/hash-generator/)
- [HMAC Generator](https://praticulus.com/hmac-generator/)
- [Image Compressor](https://praticulus.com/image-compressor/)
- [JSON Formatter & Validator](https://praticulus.com/json-formatter/)
- [JWT Decoder](https://praticulus.com/jwt-decoder/)
- [Lorem Ipsum Generator](https://praticulus.com/lorem-ipsum/)
- [Markdown Preview](https://praticulus.com/markdown-preview/)
- [Markdown to HTML](https://praticulus.com/markdown-to-html/)
- [Palette Generator](https://praticulus.com/palette-generator/)
- [Password Generator](https://praticulus.com/password-generator/)
- [QR Code Generator](https://praticulus.com/qr-generator/)
- [Regex Tester](https://praticulus.com/regex-tester/)
- [SQL Formatter](https://praticulus.com/sql-formatter/)
- [Text Case Converter](https://praticulus.com/text-case/)
- [TOTP Generator](https://praticulus.com/totp-generator/)
- [Unix Timestamp Converter](https://praticulus.com/timestamp-converter/)
- [URL Encoder / Decoder](https://praticulus.com/url-encoder/)
- [UUID Generator](https://praticulus.com/uuid-generator/)
- [Word Counter](https://praticulus.com/word-counter/)
- [XML Formatter](https://praticulus.com/xml-formatter/)
- [YAML Formatter](https://praticulus.com/yaml-formatter/)

## Privacy

Trust should not rely on what we say. Every tool runs in your browser, and this repository holds the exact source behind it, so you can open DevTools and confirm that your input never leaves the page. The one network call Praticulus makes is an anonymous JavaScript error report (the error message, stack trace and page path, never your input), sent to our own infrastructure to help fix bugs and described in full in the [privacy policy](https://praticulus.com/privacy/).

## Tech

Praticulus is intentionally simple: static HTML, CSS, and vanilla JavaScript, with no build step and no framework. Third-party libraries (for example syntax highlighting or Markdown rendering) are self-hosted and loaded only on the pages that need them. Each tool is a folder with its `index.html`, and its logic lives in `js/tools/<tool>.js`: the Content-Security-Policy blocks inline scripts.

## Contributing

New tool ideas and fixes are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for the tool template and the rules that keep Praticulus private and fast.

## Security

To report a vulnerability, see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE) © 2026 [Jamal Tantaoui](https://tantaoui.com/). The libraries and fonts made by others keep their own licenses, listed on the [Licenses](https://praticulus.com/licenses/) page.

---

Praticulus is built and maintained by [Iris Digital](https://irisdigital.tech/).
