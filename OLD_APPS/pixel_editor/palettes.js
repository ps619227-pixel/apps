/* Palette data: https://lospec.com/palette-list/ ; artists credited per entry. */
const PALETTES = [
 {name:'Classic handheld · 4',artist:'Nintendo Game Boy',slug:'2-bit-grayscale',colors:'000000 555555 aaaaaa ffffff'},
 {name:'ENDESGA · 8',artist:'ENDESGA',slug:'endesga-8',colors:'fdfdf8 d32734 da7d22 e6da29 28c641 2d93dd 7b53ad 1b1c33'},
 {name:'ENDESGA · 16',artist:'ENDESGA',slug:'endesga-16',colors:'e4a672 b86f50 743f39 3f2832 9e2835 e53b44 fb922b ffe762 63c64d 327345 193d3f 4f6781 afbfd2 ffffff 2ce8f4 0484d1'},
 {name:'ENDESGA · 32',artist:'ENDESGA',slug:'endesga-32',colors:'be4a2f d77643 ead4aa e4a672 b86f50 733e39 3e2731 a22633 e43b44 f77622 feae34 fee761 63c74d 3e8948 265c42 193c3e 124e89 0099db 2ce8f5 ffffff c0cbdc 8b9bb4 5a6988 3a4466 262b44 181425 ff0044 68386c b55088 f6757a e8b796 c28569'},
 {name:'ENDESGA · 64',artist:'ENDESGA',slug:'endesga-64',colors:'ff0040 131313 1b1b1b 272727 3d3d3d 5d5d5d 858585 b4b4b4 ffffff c7cfdd 92a1b9 657392 424c6e 2a2f4e 1a1932 0e071b 1c121c 391f21 5d2c28 8a4836 bf6f4a e69c69 f6ca9f f9e6cf edab50 e07438 c64524 8e251d ff5000 ed7614 ffa214 ffc825 ffeb57 d3fc7e 99e65f 5ac54f 33984b 1e6f50 134c4c 0c2e44 00396d 0069aa 0098dc 00cdf9 0cf1ff 94fdff fdd2ed f389f5 db3ffd 7a09fa 3003d9 0c0293 03193f 3b1443 622461 93388f ca52c9 c85086 f68187 f5555d ea323c c42430 891e2b 571c27'}
].map(p=>({...p,colors:p.colors.split(' ').map(c=>'#'+c)}));
