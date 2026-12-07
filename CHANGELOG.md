# Changelog

## [1.3.1](https://github.com/iamjava-com/apione-studio/compare/v1.3.0...v1.3.1) (2026-12-07)


### Bug Fixes

* keep unsaved edits when the project is renamed ([#55](https://github.com/iamjava-com/apione-studio/issues/55)) ([b7b4d88](https://github.com/iamjava-com/apione-studio/commit/b7b4d88bb25b155416eb0b02dfa2456c514849e5))
* show a loading state, not unsaved changes, while a spec loads ([#54](https://github.com/iamjava-com/apione-studio/issues/54)) ([8649b57](https://github.com/iamjava-com/apione-studio/commit/8649b57e1bd68f7e10493e182728750b25f5c8f9))

## [1.3.0](https://github.com/iamjava-com/apione-studio/compare/v1.2.2...v1.3.0) (2026-12-04)


### Features

* endpoint docs drawn in the app, with Markdown and a try-it panel ([#42](https://github.com/iamjava-com/apione-studio/issues/42)) ([e07df06](https://github.com/iamjava-com/apione-studio/commit/e07df06478e690d2b57a1fa5551d1490e942970d))
* endpoint stages are visible to every role, set from the header ([#43](https://github.com/iamjava-com/apione-studio/issues/43)) ([440fc1a](https://github.com/iamjava-com/apione-studio/commit/440fc1abeec6106516c0a1aad48a6ab3bd9043fc))
* endpoint-centric workspace replaces the Design/Mock/Docs modes ([#41](https://github.com/iamjava-com/apione-studio/issues/41)) ([3b800de](https://github.com/iamjava-com/apione-studio/commit/3b800de0dd6ec16b71e00d481067e6c5d56dd7a2))
* redesign the history compare panel ([#46](https://github.com/iamjava-com/apione-studio/issues/46)) ([bf2d9cb](https://github.com/iamjava-com/apione-studio/commit/bf2d9cb1fc7218820f8ca8595e43902c1bb992b7))
* viewers and testers can read the version history ([#45](https://github.com/iamjava-com/apione-studio/issues/45)) ([b5ee203](https://github.com/iamjava-com/apione-studio/commit/b5ee203cf217ba6b746a39b53eca2dc92c1024db))


### Bug Fixes

* **deps:** patch cross-spawn, minimatch and brace-expansion ([#50](https://github.com/iamjava-com/apione-studio/issues/50)) ([e9f6f7e](https://github.com/iamjava-com/apione-studio/commit/e9f6f7e12c0cbabe13c6f4ad6d293895beec07f8))
* **deps:** upgrade Scalar to 1.86 ([#51](https://github.com/iamjava-com/apione-studio/issues/51)) ([e7d21e0](https://github.com/iamjava-com/apione-studio/commit/e7d21e07340d492f52115e32e4d29a2909c1eda1))
* dragged outline and history widths survive a mode switch ([#38](https://github.com/iamjava-com/apione-studio/issues/38)) ([2f4f804](https://github.com/iamjava-com/apione-studio/commit/2f4f80419de9b507f4459b1c69f4f65798d2f0a9))
* keep the session token out of scripted mocks ([#48](https://github.com/iamjava-com/apione-studio/issues/48)) ([d441a83](https://github.com/iamjava-com/apione-studio/commit/d441a83787cec79e9538da72a65b188b717df9c1))
* render descriptions through GitHub's HTML allowlist ([#49](https://github.com/iamjava-com/apione-studio/issues/49)) ([6ea383c](https://github.com/iamjava-com/apione-studio/commit/6ea383ccfcebf221b64ba02a29ef040ef4d878e6))
* switching a mock to auto asks before dropping its unsaved code ([#44](https://github.com/iamjava-com/apione-studio/issues/44)) ([45dabc1](https://github.com/iamjava-com/apione-studio/commit/45dabc105075930ed68add8484b1724a00c38733))


### Performance Improvements

* the outline stays smooth at 5,000 endpoints ([#40](https://github.com/iamjava-com/apione-studio/issues/40)) ([bcf36c6](https://github.com/iamjava-com/apione-studio/commit/bcf36c6889a5210f2b49e14a6a9b2321a5516e2f))

## [1.2.2](https://github.com/iamjava-com/apione-studio/compare/v1.2.1...v1.2.2) (2026-11-30)


### Bug Fixes

* change analysis no longer resolves $refs or reports a failed diff as "no changes" ([#37](https://github.com/iamjava-com/apione-studio/issues/37)) ([a6fc24c](https://github.com/iamjava-com/apione-studio/commit/a6fc24cbc02e931b35f47ebd9b79c2698eb115ec))
* usernames show without an @ prefix ([#35](https://github.com/iamjava-com/apione-studio/issues/35)) ([6c440b6](https://github.com/iamjava-com/apione-studio/commit/6c440b6e9f05da667727eba1b0fe6b32aee595d5))

## [1.2.1](https://github.com/iamjava-com/apione-studio/compare/v1.2.0...v1.2.1) (2026-11-30)


### Bug Fixes

* **deps:** fast-jwt, fastify, fast-uri and js-yaml advisories ([#32](https://github.com/iamjava-com/apione-studio/issues/32)) ([f0a30cf](https://github.com/iamjava-com/apione-studio/commit/f0a30cf027918a54b1bd196807ea8aaecaaa3dec))

## [1.2.0](https://github.com/iamjava-com/apione-studio/compare/v1.1.0...v1.2.0) (2026-09-07)


### Features

* dialogs, menus and the command palette arrive instead of popping ([#24](https://github.com/iamjava-com/apione-studio/issues/24)) ([31cdb39](https://github.com/iamjava-com/apione-studio/commit/31cdb394416d5e501c2834291d28e2a8ef2e0f29))
* every wait shows itself on the control that started it ([#19](https://github.com/iamjava-com/apione-studio/issues/19)) ([d1098d0](https://github.com/iamjava-com/apione-studio/commit/d1098d01914fd84d62704af4801697df4efed7d5))


### Bug Fixes

* a never-saved project's Mock tab asks for a save, not for patience ([#23](https://github.com/iamjava-com/apione-studio/issues/23)) ([37f1a8b](https://github.com/iamjava-com/apione-studio/commit/37f1a8b3e1b21bb70153c4b5f446187e0a035f0a))
* a second drag between groups no longer undoes the first on screen ([#28](https://github.com/iamjava-com/apione-studio/issues/28)) ([b02b13e](https://github.com/iamjava-com/apione-studio/commit/b02b13e69777983214f210ad8be6425b3f2dd8b7))
* a view whose code fails to load says so instead of blaming the document ([#22](https://github.com/iamjava-com/apione-studio/issues/22)) ([7a39069](https://github.com/iamjava-com/apione-studio/commit/7a390699bfdf09b471e3c61a29609b2f26e472fe))
* the breaking-changes list closes on a click elsewhere, like every popup ([#29](https://github.com/iamjava-com/apione-studio/issues/29)) ([0cd5a16](https://github.com/iamjava-com/apione-studio/commit/0cd5a16f89984822eb26c60d2d6bb74b3adeba50))

## [1.1.0](https://github.com/iamjava-com/apione-studio/compare/v1.0.4...v1.1.0) (2026-08-31)


### Features

* a diff of just the endpoint behind each history row ([#8](https://github.com/iamjava-com/apione-studio/issues/8)) ([1d2f7b6](https://github.com/iamjava-com/apione-studio/commit/1d2f7b634bfe1f5ee3e46feeecb86c68ef7f65ff))
* changelog between two versions of the spec ([#5](https://github.com/iamjava-com/apione-studio/issues/5)) ([12c0a25](https://github.com/iamjava-com/apione-studio/commit/12c0a2510ad5c15b019194a495ce95d7297c2d86))
* history lists what changed per endpoint ([#6](https://github.com/iamjava-com/apione-studio/issues/6)) ([86b2efd](https://github.com/iamjava-com/apione-studio/commit/86b2efd6498ef021d03ccc9370f10b0c5c76a65e))
* history rows show the endpoint summary and whether it breaks ([#15](https://github.com/iamjava-com/apione-studio/issues/15)) ([47cd607](https://github.com/iamjava-com/apione-studio/commit/47cd607e963c727a5bd3caa2a063d16b1523faf3))


### Bug Fixes

* form typing and outline drags stutter on large specs ([#4](https://github.com/iamjava-com/apione-studio/issues/4)) ([f57a6cb](https://github.com/iamjava-com/apione-studio/commit/f57a6cb3f8740e817e966692f9b01ef8500ead30))
* switching to the YAML view blanks the pane ([#14](https://github.com/iamjava-com/apione-studio/issues/14)) ([9f252b8](https://github.com/iamjava-com/apione-studio/commit/9f252b871c2265293026f4df18f6ff664b41d206))
* the outline blanks for a moment when switching to the YAML view ([#10](https://github.com/iamjava-com/apione-studio/issues/10)) ([c5d4bd1](https://github.com/iamjava-com/apione-studio/commit/c5d4bd13a1287b389bbf5f5726d48bf15e3e44aa))

## [1.0.4](https://github.com/iamjava-com/apione-studio/compare/v1.0.3...v1.0.4) (2026-08-28)


### Bug Fixes

* history freezes the tab when diffing two large, differently ordered versions ([b6bdd56](https://github.com/iamjava-com/apione-studio/commit/b6bdd5635b0a4fcfed55f5b1ed26d9a09ecf015a))
* opening the history panel collapses the outline ([7f7d1b9](https://github.com/iamjava-com/apione-studio/commit/7f7d1b9b49ddc6cbdc4846747d0a09bdcc7a4ca0))

## [1.0.3](https://github.com/iamjava-com/apione-studio/compare/v1.0.2...v1.0.3) (2026-08-26)


### Bug Fixes

* history panel freezes on large specs ([2a94f0b](https://github.com/iamjava-com/apione-studio/commit/2a94f0be8d5d3f869b6d528b6688ff5f5c1ab66b))
* YAML view loses keystrokes and stutters on large specs ([5fed216](https://github.com/iamjava-com/apione-studio/commit/5fed21693baa66f9087d61777707cbbf8454ff74))
