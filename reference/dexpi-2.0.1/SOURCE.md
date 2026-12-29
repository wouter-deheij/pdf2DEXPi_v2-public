# DEXPI 2.0.1 model files

Unmodified copies from the published specification, <https://dexpi.org/specification/2.0.1/html/> (`_static/`), used by `server/pipeline/validate.ts` to check every DEXPI file we write.

| File | SHA-256 |
|---|---|
| `DEXPI_XML_Schema.xsd` | `0bd6568b7c52fd59ac4ef6d8547ab2b2aa890c009a3a1bfbc5d7cc18c53b36e6` |
| `Core.xml` | `7136f8440c08c8bf7759c4e9eb614b046cc3196f2f45695122629a2020e61e4a` |
| `Plant.xml` | `0a5175535c1263464fee653c7b99f38eb810c15824f84155748eac165f50edbf` |

© DEXPI Initiative, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

# Validator

`server/pipeline/validate.ts` is a TypeScript port of `validate.py` and `metamodel.py` from the PID-to-Knowledge-Graph skill (pid-to-kg), used under this license:

MIT License

Copyright (c) 2026 The pid-to-kg contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
