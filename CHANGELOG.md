## [3.11.1](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.11.0...v3.11.1) (2026-12-31)

### Bug Fixes

* **deps:** pin minimatch 11.0.31 for GHSA-p9q2-3w37-w9wr ([#74](https://github.com/springfield-ham-radio/ham-radio-driver/issues/74)) ([96849ab](https://github.com/springfield-ham-radio/ham-radio-driver/commit/96849ab020a8401f4e5405427bf24e378a48a7a4))

## [3.11.0](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.10.2...v3.11.0) (2026-12-29)

### Features

* read variable-length replies in top-level unframed exchanges ([#73](https://github.com/springfield-ham-radio/ham-radio-driver/issues/73)) ([e954ffd](https://github.com/springfield-ham-radio/ham-radio-driver/commit/e954ffdec7e3e59db1676ab47aee60c683521bdc))

## [3.10.2](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.10.1...v3.10.2) (2026-12-21)

### Bug Fixes

* **deps:** bump @springfield/ham-radio-utils ([36a1ba5](https://github.com/springfield-ham-radio/ham-radio-driver/commit/36a1ba5c52b534a8698fefae42c1fbe52b1c57bd))

## [3.10.1](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.10.0...v3.10.1) (2026-12-14)

### Bug Fixes

* **deps:** bump @springfield/ham-radio-api ([e54feec](https://github.com/springfield-ham-radio/ham-radio-driver/commit/e54feec094f454ef7b0a50d92caf2040a7a845e9))

## [3.10.0](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.9.1...v3.10.0) (2026-12-06)

### Features

* **framing:** import frame codec from ham-radio-utils ([5a30387](https://github.com/springfield-ham-radio/ham-radio-driver/commit/5a30387454eb23f23cc15815a2362a983b1039c5))
* **framing:** record lastReceivedFrame for framed replies ([85fea68](https://github.com/springfield-ham-radio/ham-radio-driver/commit/85fea68f0d13b246dc8359c5917f78e56618e728))

### Bug Fixes

* **firmware:** fill {label} and every {value} in the refusal message ([4205853](https://github.com/springfield-ham-radio/ham-radio-driver/commit/42058532c74d58b5e7216fd5b1d6058e77215708))
* **firmware:** insert label and value literally in the refusal message ([d5979f0](https://github.com/springfield-ham-radio/ham-radio-driver/commit/d5979f04476c1ccd13bca6e5c6bf05a3fdec44c7))
* **firmware:** match regex rules against the whole value ([6f34c40](https://github.com/springfield-ham-radio/ham-radio-driver/commit/6f34c4085d1e74d7a64b59b9084a7f7bbf0f91a0))
* **firmware:** normalise version captures before semver comparison ([157db16](https://github.com/springfield-ham-radio/ham-radio-driver/commit/157db16ce324b6691e96304612f68a3b88643af1))
* **framing:** clear port residue before every framed send ([863a654](https://github.com/springfield-ham-radio/ham-radio-driver/commit/863a6542a31b10e9cbc9b49ac890d5da79880d57))
* **framing:** keep residue for framed exchanges that only expect ([33af006](https://github.com/springfield-ham-radio/ham-radio-driver/commit/33af00614519cd02ebbd1d158191c44176d9d5b1))
* **write:** wait for the step delay before write verify ([f45872c](https://github.com/springfield-ham-radio/ham-radio-driver/commit/f45872cd51aaa693df9cef5c0c58e6619a1992ad))

## [3.9.1](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.9.0...v3.9.1) (2026-12-05)

### Bug Fixes

* **deps:** bump cross-spawn from 7.0.6 to 7.1.2 ([f23fc8a](https://github.com/springfield-ham-radio/ham-radio-driver/commit/f23fc8ad681cf08853d055e057048b09096fec48))

## [3.9.0](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.8.2...v3.9.0) (2026-12-05)

### Features

* **protocol:** add framing layer, typed placeholders and firmware gate ([#56](https://github.com/springfield-ham-radio/ham-radio-driver/issues/56)) ([67fb75b](https://github.com/springfield-ham-radio/ham-radio-driver/commit/67fb75bdb3a2c694a1d05fff2cbb37ed7f631d73))

### Bug Fixes

* **deps:** bump the production-npm group with 2 updates ([#54](https://github.com/springfield-ham-radio/ham-radio-driver/issues/54)) ([8365ed9](https://github.com/springfield-ham-radio/ham-radio-driver/commit/8365ed9e2f595ecedde89a08dbf998e71b689e8d))

## [3.8.2](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.8.1...v3.8.2) (2026-11-24)

### Bug Fixes

* **deps:** bump lodash-es from 4.17.21 to 4.18.1 ([#46](https://github.com/springfield-ham-radio/ham-radio-driver/issues/46)) ([9826ed5](https://github.com/springfield-ham-radio/ham-radio-driver/commit/9826ed5ac661fc9dc8e6cffd702b3c529d0fd3e0))
* **deps:** bump the production-npm group with 2 updates ([#47](https://github.com/springfield-ham-radio/ham-radio-driver/issues/47)) ([aca1fb1](https://github.com/springfield-ham-radio/ham-radio-driver/commit/aca1fb12fb8338723411caad6ad7ae900e229ea8))
* **release:** pin conventional-changelog-conventionalcommits to 10.4.1 ([#52](https://github.com/springfield-ham-radio/ham-radio-driver/issues/52)) ([123f4f4](https://github.com/springfield-ham-radio/ham-radio-driver/commit/123f4f4ea25929f6c74150bef2fca38fcc0abda2))

## [3.8.1](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.8.0...v3.8.1) (2026-11-07)

### Bug Fixes

* **deps:** bump @springfield/ham-radio-utils ([#39](https://github.com/springfield-ham-radio/ham-radio-driver/issues/39)) ([033af08](https://github.com/springfield-ham-radio/ham-radio-driver/commit/033af08dac5455bc86d23b132bb8660428889953))
* **deps:** bump @springfield/ham-radio-utils ([#42](https://github.com/springfield-ham-radio/ham-radio-driver/issues/42)) ([4693afd](https://github.com/springfield-ham-radio/ham-radio-driver/commit/4693afd2838f9cfe42fdb5c3c6b4bbd805a4bd37))
* **deps:** bump fast-uri from 3.1.8 to 3.1.9 ([#41](https://github.com/springfield-ham-radio/ham-radio-driver/issues/41)) ([9d8e711](https://github.com/springfield-ham-radio/ham-radio-driver/commit/9d8e71120937138f3111eb6ef704a990f9af96f9))
* **deps:** bump undici from 6.28.0 to 6.29.1 ([#44](https://github.com/springfield-ham-radio/ham-radio-driver/issues/44)) ([2967dcc](https://github.com/springfield-ham-radio/ham-radio-driver/commit/2967dcc3a1a0cc5927de7e584f78e718ffd1511d))

## [3.8.0](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.7.0...v3.8.0) (2026-10-22)

### Features

* **th-f6:** read and write the remaining menu settings ([#38](https://github.com/springfield-ham-radio/ham-radio-driver/issues/38)) ([84cfec9](https://github.com/springfield-ham-radio/ham-radio-driver/commit/84cfec94576f26fd6d6898ff7bdb96a5d92fad4a))

## [3.7.0](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.6.1...v3.7.0) (2026-10-22)

### Features

* **th-f6:** read and write live CAT settings block ([#37](https://github.com/springfield-ham-radio/ham-radio-driver/issues/37)) ([190d50c](https://github.com/springfield-ham-radio/ham-radio-driver/commit/190d50c6091ea70ff843de9e0a03c0cf21ea00a7))

## [3.6.1](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.6.0...v3.6.1) (2026-10-22)

### Bug Fixes

* buffer split USB serial reads with session residue ([#36](https://github.com/springfield-ham-radio/ham-radio-driver/issues/36)) ([f1fe3e1](https://github.com/springfield-ham-radio/ham-radio-driver/commit/f1fe3e1255652fe948c19db8e64566b3c9f1836d))

## [3.6.0](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.5.5...v3.6.0) (2026-10-21)

### Features

* **protocol:** run onError cleanup steps after failure or cancel ([#33](https://github.com/springfield-ham-radio/ham-radio-driver/issues/33)) ([ab157a3](https://github.com/springfield-ham-radio/ham-radio-driver/commit/ab157a3b03c841b04c6fc14ca60a2348cc0a8193))

### Bug Fixes

* **deps:** bump the production-npm group with 2 updates ([#31](https://github.com/springfield-ham-radio/ham-radio-driver/issues/31)) ([31c29e0](https://github.com/springfield-ham-radio/ham-radio-driver/commit/31c29e02b0d20924938dc5fcf4ef6db34f406342))

## [3.5.5](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.5.4...v3.5.5) (2026-10-13)

### Bug Fixes

* **deps:** bump handlebars from 4.7.8 to 4.7.10 ([#28](https://github.com/springfield-ham-radio/ham-radio-driver/issues/28)) ([ce1c71e](https://github.com/springfield-ham-radio/ham-radio-driver/commit/ce1c71ebdc53c05b647def677107deb4942bf33f))
* **deps:** bump source-map-js from 1.2.1 to 1.2.2 ([#27](https://github.com/springfield-ham-radio/ham-radio-driver/issues/27)) ([0e2e325](https://github.com/springfield-ham-radio/ham-radio-driver/commit/0e2e325c6b44d0cf24624591c0cc24eba16c3ef9))

## [3.5.4](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.5.3...v3.5.4) (2026-10-12)

### Bug Fixes

* **cat:** TH-F6 MNA padding and CAT write rejection handling ([#26](https://github.com/springfield-ham-radio/ham-radio-driver/issues/26)) ([1469b77](https://github.com/springfield-ham-radio/ham-radio-driver/commit/1469b77e001b11ff76a26becbc89c00ab132154f)), closes [#24](https://github.com/springfield-ham-radio/ham-radio-driver/issues/24) [#25](https://github.com/springfield-ham-radio/ham-radio-driver/issues/25)

## [3.5.3](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.5.2...v3.5.3) (2026-10-12)

### Bug Fixes

* **deps:** bump brace-expansion from 2.1.4 to 2.1.7 ([#15](https://github.com/springfield-ham-radio/ham-radio-driver/issues/15)) ([d03e84b](https://github.com/springfield-ham-radio/ham-radio-driver/commit/d03e84b61d4e49651e523ebe9130516146d83a1c))

## [3.5.2](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.5.1...v3.5.2) (2026-10-12)

### Bug Fixes

* **deps:** bump fast-uri from 3.1.7 to 3.1.8 ([#16](https://github.com/springfield-ham-radio/ham-radio-driver/issues/16)) ([2c36009](https://github.com/springfield-ham-radio/ham-radio-driver/commit/2c3600928d13dcdb84662b66e80690920f96a854))

## [3.5.1](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.5.0...v3.5.1) (2026-10-04)

### Bug Fixes

* **deps:** bump @springfield/ham-radio-api to ^18.0.1 ([#19](https://github.com/springfield-ham-radio/ham-radio-driver/issues/19)) ([ae5c4c4](https://github.com/springfield-ham-radio/ham-radio-driver/commit/ae5c4c47dae5412f234aa8871b0d2d44f4a7ca3d))

## [3.5.0](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.4.2...v3.5.0) (2026-09-25)

### Features

* prefix the next read block when a chunk ack times out ([bf0376f](https://github.com/springfield-ham-radio/ham-radio-driver/commit/bf0376f2d125f70c68bdcbb73c4882a2e9daea2b))

### Bug Fixes

* update @springfield/ham-radio-api to 17.12.0 and @springfield/ham-radio-utils to 4.15.0 ([d3f9012](https://github.com/springfield-ham-radio/ham-radio-driver/commit/d3f9012154e979193e6131f0b385ffa05ff2d2b3))

## [3.4.2](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.4.1...v3.4.2) (2026-09-24)

### Bug Fixes

* update @springfield/ham-radio-utils to 4.14.0 ([a8562db](https://github.com/springfield-ham-radio/ham-radio-driver/commit/a8562dba310b324a721b3cb17bd262bdf4b9e66e))

## [3.4.1](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.4.0...v3.4.1) (2026-09-15)

### Bug Fixes

* update [@springfield](https://github.com/springfield) packages to API 17.10.0 and utils 4.12.4 ([2f4f436](https://github.com/springfield-ham-radio/ham-radio-driver/commit/2f4f436408393b02d8f536c9df708a272703a714))

## [3.4.0](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.3.5...v3.4.0) (2026-09-15)

### Features

* honor delay on chunked memory reads ([b49bc40](https://github.com/springfield-ham-radio/ham-radio-driver/commit/b49bc40a644c9e7390f0ebbe9c632d3a1b51cf10))

## [3.3.5](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.3.4...v3.3.5) (2026-09-14)

### Bug Fixes

* update [@springfield](https://github.com/springfield) packages to API 17.9.3 and utils 4.12.3 ([4127c56](https://github.com/springfield-ham-radio/ham-radio-driver/commit/4127c5678f9142eaa994ca0b7ef19ac4602b36b3))

## [3.3.4](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.3.3...v3.3.4) (2026-09-14)

### Bug Fixes

* update [@springfield](https://github.com/springfield) packages to API 17.9.2 and utils 4.12.2 ([85260bd](https://github.com/springfield-ham-radio/ham-radio-driver/commit/85260bd12eb11f48d70cec51abbfe244cc63e253))

## [3.3.3](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.3.2...v3.3.3) (2026-09-14)

### Bug Fixes

* update [@springfield](https://github.com/springfield) packages to API 17.9.1 and utils 4.12.1 ([afa74bf](https://github.com/springfield-ham-radio/ham-radio-driver/commit/afa74bfa39d0594b0efa3f4101df23ab9664db56))

## [3.3.2](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.3.1...v3.3.2) (2026-09-14)

### Bug Fixes

* update [@springfield](https://github.com/springfield) packages to API 17.9.0 and utils 4.12.0 ([ee6582e](https://github.com/springfield-ham-radio/ham-radio-driver/commit/ee6582e2d29e8124697e3a1d211b4d83e8d100ec))

## [3.3.1](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.3.0...v3.3.1) (2026-09-13)

### Bug Fixes

* update [@springfield](https://github.com/springfield) packages to API 17.8.0 and utils 4.11.0 ([d790b3a](https://github.com/springfield-ham-radio/ham-radio-driver/commit/d790b3aba1f07c5a07e0aac1bfa3fb740cb02474))

## [3.3.0](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.2.0...v3.3.0) (2026-09-08)

### Features

* execute Kenwood live CAT memory read and write ([32b087c](https://github.com/springfield-ham-radio/ham-radio-driver/commit/32b087c15dc99bdca5626593bd7ff576d6c68d95))

### Bug Fixes

* update [@springfield](https://github.com/springfield) packages to API 17.5.0 and utils 4.9.0 ([b8654d8](https://github.com/springfield-ham-radio/ham-radio-driver/commit/b8654d858aed6accb0f1468812481de95e79c8b9))

## [3.2.0](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.1.2...v3.2.0) (2026-08-28)

### Features

* support Kenwood clone $block, baud switching, and RTS/CTS ([73e3e61](https://github.com/springfield-ham-radio/ham-radio-driver/commit/73e3e6118e49001e87472ef58f610ee0d2ef1bb9))

## [3.1.2](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.1.1...v3.1.2) (2026-08-23)

### Bug Fixes

* cd into driver repo before install for correct Yarn resolution ([13fd1b2](https://github.com/springfield-ham-radio/ham-radio-driver/commit/13fd1b22bc824f3ebf56479831fd06fdb59aa21f))

## [3.1.1](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.1.0...v3.1.1) (2026-08-23)

### Bug Fixes

* update @springfield/ham-radio-api to ^17.3.0 ([89d1ec5](https://github.com/springfield-ham-radio/ham-radio-driver/commit/89d1ec5ef268ee60ff6f9c7d7a0be08216aabbeb))

## [3.1.0](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.0.3...v3.1.0) (2026-08-23)

### Features

* upload memory in configurable write chunks with skip ranges ([0d76dd3](https://github.com/springfield-ham-radio/ham-radio-driver/commit/0d76dd35ee9a0f9780b6e7460fc318a7de5d8599))

## [3.0.3](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.0.2...v3.0.3) (2026-08-22)

### Bug Fixes

* unpipe the byte-length parser after each exchange ([578b410](https://github.com/springfield-ham-radio/ham-radio-driver/commit/578b4102ae5e4699829fd7cef43852b673eea368))

## [3.0.2](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.0.1...v3.0.2) (2026-08-22)

### Bug Fixes

* update @springfield/ham-radio-utils to 4.1.1 ([3e99ce3](https://github.com/springfield-ham-radio/ham-radio-driver/commit/3e99ce3451969b819744a35e11465fa3abd5981b))

## [3.0.1](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v3.0.0...v3.0.1) (2026-08-22)

### Bug Fixes

* weight protocol progress by serial operations ([c0c3255](https://github.com/springfield-ham-radio/ham-radio-driver/commit/c0c3255453da77140803bfe4312fce33f7140a58))

## [3.0.0](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v2.0.0...v3.0.0) (2026-08-22)

### ⚠ BREAKING CHANGES

* published package major is 3.0.0; consume that instead of the unpublished 2.0.0 tag.

Co-authored-by: Cursor <cursoragent@cursor.com>

### Features

* republish past historical npm 2.x versions ([c1e2f70](https://github.com/springfield-ham-radio/ham-radio-driver/commit/c1e2f70fa46d242789c1f50149b5a712291bcaad))

## [2.0.0](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v1.8.4...v2.0.0) (2026-08-22)

### ⚠ BREAKING CHANGES

* old send/receive/setVariable and pattern validators are removed.

Co-authored-by: Cursor <cursoragent@cursor.com>

### Features

* replace protocol executors with send/expect DSL ([869be34](https://github.com/springfield-ham-radio/ham-radio-driver/commit/869be3442eadb292b6947317f6bf88467db3279e))

## [1.8.4](https://github.com/springfield-ham-radio/ham-radio-driver/compare/v1.8.3...v1.8.4) (2026-08-22)

### Bug Fixes

* migrate to TypeScript 7 and update dependencies ([08a05cd](https://github.com/springfield-ham-radio/ham-radio-driver/commit/08a05cddb99f44bf3c6c470df3b67d25fda06014))

## <small>1.8.3 (2025-12-17)</small>

* fix: update dependencies ([ce91df7](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/ce91df7))
* Merge branch 'renovate/oxlint-1.x' into 'main' ([f355c57](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/f355c57))
* chore(deps): update dependency oxlint to v1.28.0 ([7d4c8e9](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/7d4c8e9))

## <small>1.8.2 (2025-11-01)</small>

* Merge branch 'renovate/chai-5.x' into 'main' ([a80f6b6](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/a80f6b6))
* Merge branch 'renovate/springfield-ham-radio-api-16.x' into 'main' ([501e2f7](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/501e2f7))
* fix(deps): update dependency @springfield/ham-radio-api to ^16.3.2 ([f7d2ee4](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/f7d2ee4))
* chore(deps): update dependency @types/chai to v5.2.3 ([44bbc55](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/44bbc55))

## <small>1.8.1 (2025-10-29)</small>

* Merge branch 'renovate/chai-6.x' into 'main' ([ed96a30](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/ed96a30))
* Merge branch 'renovate/oxlint-1.x' into 'main' ([8ec9086](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/8ec9086))
* Merge branch 'renovate/oxlint-1.x' into 'main' ([f128f54](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/f128f54))
* Merge branch 'renovate/semantic-release-monorepo' into 'main' ([f4d54e7](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/f4d54e7))
* Merge branch 'renovate/springfield-ham-radio-api-16.x' into 'main' ([83e1c5e](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/83e1c5e))
* Merge branch 'renovate/tsx-4.x' into 'main' ([d73af63](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/d73af63))
* fix(deps): update dependency @springfield/ham-radio-api to ^16.3.1 ([8efdc61](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/8efdc61))
* chore(deps): update dependency @semantic-release/gitlab to v13.2.9 ([d571e47](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/d571e47))
* chore(deps): update dependency chai to v6.2.0 ([2f051dd](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/2f051dd))
* chore(deps): update dependency oxlint to v1.19.0 ([8e1ba5b](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/8e1ba5b))
* chore(deps): update dependency oxlint to v1.23.0 ([df90593](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/df90593))
* chore(deps): update dependency tsx to v4.20.6 ([d56d169](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/d56d169))
* test: remove outdated radio driver JSON files and update integration tests ([8cc2d9b](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/8cc2d9b))

## 1.8.0 (2025-09-14)

* feat: enhance memory configuration and address handling ([b8604d0](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/b8604d0))

## 1.7.0 (2025-09-13)

* feat: update dependencies and enhance memory configuration ([03b15e0](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/03b15e0))

## 1.6.0 (2025-09-13)

* feat: add getSerialLogData method to RadioDriver and enhance SerialLogger with getLogData method ([2988d03](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/2988d03))
* Merge branch 'renovate/oxlint-1.x' into 'main' ([f07eb9b](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/f07eb9b))
* chore(deps): update dependency oxlint to v1.15.0 ([2bdf392](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/2bdf392))

## <small>1.5.2 (2025-09-12)</small>

* Merge branch 'renovate/loglayer-6.x' into 'main' ([1c0d4e2](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/1c0d4e2))
* fix(deps): update dependency loglayer to ^6.7.0 ([8ae29ff](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/8ae29ff))

## <small>1.5.1 (2025-09-12)</small>

* fix: update ReadSegmentExecutor and expression-utils for big-endian support ([d073262](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/d073262))

## 1.5.0 (2025-09-12)

* feat: enhance RadioDriver to support user-specific serial log file paths ([28b1f48](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/28b1f48))

## 1.4.0 (2025-09-12)

* feat: enhance SerialLogger to buffer and group log entries ([617c58b](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/617c58b))
* test: streamline SerialLogger tests and add static methods for data conversion ([d537a48](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/d537a48))

## <small>1.3.1 (2025-09-12)</small>

* fix: remove writeLogFile calls from SerialLogger methods ([87dac01](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/87dac01))

## 1.3.0 (2025-09-11)

* feat: force version bump ([d576949](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/d576949))
* test: update SerialLogger tests to use JSON format and remove MockLogLayer dependency ([27f1793](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/27f1793))
* feature: update SerialLogger to use JSON format for logging ([5fca513](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/5fca513))

## <small>1.2.1 (2025-09-05)</small>

* Merge branch 'renovate/chai-5.x' into 'main' ([1655f57](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/1655f57))
* Merge branch 'renovate/semantic-release-monorepo' into 'main' ([13fb934](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/13fb934))
* Merge branch 'renovate/tsx-4.x' into 'main' ([01506fa](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/01506fa))
* Merge branch 'renovate/yarn-monorepo' into 'main' ([f6847e1](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/f6847e1))
* chore(deps): update dependency @semantic-release/gitlab to v13.2.8 ([a8b1252](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/a8b1252))
* chore(deps): update dependency chai to v5.3.3 ([97e4042](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/97e4042))
* chore(deps): update dependency tsx to v4.20.5 ([c3796c4](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/c3796c4))
* chore(deps): update yarn to v4.9.4 ([344640f](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/344640f))
* build: fix linting errors ([9a21865](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/9a21865))
* fix: add SerialLogger export ([29eb795](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/29eb795))

## 1.2.0 (2025-08-25)

* feat: serial port logging ([978000b](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/978000b))
* Merge branch 'renovate/semantic-release-monorepo' into 'main' ([82d570d](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/82d570d))
* Merge branch 'renovate/yarn-monorepo' into 'main' ([ee8059d](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/ee8059d))
* chore(deps): update dependency @semantic-release/gitlab to v13.2.7 ([61f26db](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/61f26db))
* chore(deps): update yarn to v4.9.3 ([52de69f](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/52de69f))

## <small>1.1.2 (2025-08-18)</small>

* fix: enhance ReadSegmentExecutor with progress tracking for chunk processing ([52c13bf](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/52c13bf))

## <small>1.1.1 (2025-08-18)</small>

* fix: update tsconfig.json to remove test directory from include ([0929e4c](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/0929e4c))

## 1.1.0 (2025-08-17)

* fix: update dependencies ([f3fc562](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/f3fc562))
* chore: add various documentation files for project standards and practices ([c89163b](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/c89163b))
* feat: add .oxlintrc.json configuration file for linting rules and settings ([76f0da1](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/76f0da1))

## <small>1.0.3 (2025-08-08)</small>

* Merge branch 'renovate/oxlint-1.x' into 'main' ([0fcfcda](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/0fcfcda))
* Merge branch 'renovate/oxlint-1.x' into 'main' ([73c7b05](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/73c7b05))
* Merge branch 'renovate/springfield-ham-radio-api-16.x' into 'main' ([3288dee](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/3288dee))
* Merge branch 'renovate/typescript-5.x' into 'main' ([44b2d49](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/44b2d49))
* fix(deps): update dependency @springfield/ham-radio-api to ^16.1.2 ([094bc69](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/094bc69))
* chore(deps): update dependency oxlint to v1.7.0 ([2ef91bb](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/2ef91bb))
* chore(deps): update dependency oxlint to v1.8.0 ([c2f9823](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/c2f9823))
* chore(deps): update dependency typescript to v5.9.2 ([e78cc71](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/e78cc71))

## <small>1.0.2 (2025-07-11)</small>

* Merge branch 'renovate/chai-5.x' into 'main' ([8446a76](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/8446a76))
* Merge branch 'renovate/loglayer-6.x' into 'main' ([77f8ba1](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/77f8ba1))
* fix(deps): update dependency loglayer to ^6.6.0 ([ad50e87](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/ad50e87))
* chore(deps): update dependency chai to v5.2.1 ([f158b90](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/f158b90))

## <small>1.0.1 (2025-07-04)</small>

* Merge branch 'renovate/pin-dependencies' into 'main' ([0cf52c0](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/0cf52c0))
* Merge branch 'renovate/springfield-ham-radio-utils-2.x' into 'main' ([5daa2fc](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/5daa2fc))
* Merge branch 'renovate/yarn-monorepo' into 'main' ([43d6c6d](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/43d6c6d))
* fix(deps): update dependency @springfield/ham-radio-utils to ^2.2.0 ([2ca4315](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/2ca4315))
* chore(deps): pin dependencies ([187ecbf](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/187ecbf))
* chore(deps): update yarn to v4.9.2 ([51c1f55](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/51c1f55))

## 1.0.0 (2025-06-24)

* ci: add GitLab CI configuration for build and release processes ([7f37874](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/7f37874))
* ci: enhance GitLab CI configuration with install stage ([bf29fec](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/bf29fec))
* feat: initial release ([c7f72af](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/c7f72af))
* chore: add license information to package.json ([04c7292](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/04c7292))
* chore: add ui logger ([96287e0](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/96287e0))
* chore: get read radio memory working ([10decdc](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/10decdc))
* chore: initial commit ([ae109fd](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/ae109fd))
* chore: update dependencies and enhance Baofeng UV-5R configuration ([b8deb00](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/b8deb00))
* refactor: mode the ui logger to the ham-radio-utils module and fix the integration tests ([cf78cfa](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/cf78cfa))
* refactor: update radio configuration and testing structure ([32a4351](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/32a4351))
* Initial commit ([5b9a028](https://gitlab.com/springfield-ham-radio/app/ham-radio-driver/commit/5b9a028))
