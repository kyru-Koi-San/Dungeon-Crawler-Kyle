# Permanent master list supplement — mob realism

Added December 1, 2026. These ten requirements supplement the existing campaign master list, not replace it. All require visual acceptance on iPhone. Partial implementation is not completion.

| Requirement | Status |
|---|---|
| Realistic anatomy and proportions | In development: dingo, goblin and grub |
| Higher-detail pixel art | In development: dingo, goblin and grub |
| Fur, skin, scales and armor textures | In development: dingo fur, goblin clothing and grub cuticle |
| Natural walking, running and crawling | In development: dingo and goblin four-phase gait; grub twelve-phase crawl |
| Species-specific attacks | Pending |
| Wounds and damage reactions | Pending |
| Death animations and corpses | Pending |
| Species size differences | Pending |
| Shadows and dynamic lighting | Pending |
| Physical variations within species | In development: three deterministic goblin name/floor variants |

Next: realistic rats, bats and arthropods; then attack and death frames. Maintain bounded sprite caches and existing save compatibility. Dingo source commit: 56ba1e4a3a7cc46c436c67f7768c5f7ab683ab96. Runtime and deployment are not yet verified.

Goblin source commit: 209e0e82c2c97314b21d81af9db0eba0ef675a9e. Variant selection is based on name and floor, so same-name mobs may still look alike. Runtime visual acceptance remains pending.

Flood grub source commit: 4de46c149d688b3398aa0e4d3e91b8360d785bbd. Twelve cached crawl poses and passive/hostile coloring integrated. Reproduction logic unchanged; runtime and dense-floor performance not yet tested.
