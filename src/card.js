const names = {
  h: "Household income",
  i: "Individual income",
  f: "Family net worth",
  a: "Income per adult",
  w: "Net worth per adult",
};
const illustration =
  '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-labelledby="card-title card-desc">\n<defs>\n<linearGradient id="sky" x1="0" x2="0" y1="0" y2="1">\n<stop stop-color="#ddf7df"/><stop offset=".58" stop-color="#cdf4dc"/><stop offset="1" stop-color="#9addbd"/>\n</linearGradient>\n<pattern id="specks" width="36" height="36" patternUnits="userSpaceOnUse"><circle cx="6" cy="10" r="1.65" fill="#398062" opacity=".1"/></pattern>\n</defs>\n<path d="M0 0H1200V630H0Z" fill="url(#sky)"/>\n<path d="M0 0H1200V630H0Z" fill="url(#specks)"/>\n<g stroke="#efad2e" stroke-width="4" stroke-linecap="round" transform="translate(956 37)">\n<path d="M79 7v9m27 4 7-10m-9 32 14-2M55 24l-8-8M43 45l-13 1"/>\n<circle cx="78" cy="50" r="24" fill="#ffdb65" stroke="none"/>\n<path d="M21 72c0-11 11-19 24-15 8-20 40-20 47 1 20-10 33 0 33 14Z" fill="#fffef0" stroke="none"/><path d="M73 84h46m8 0h13" stroke="#fffef0"/>\n</g>\n<g fill="#fffef0" opacity=".89"><path d="M84 100q3-14 21-11c4-17 24-22 36-12c9-33 50-30 58 1q21-4 25 22Z"/><path d="M104 112h11m11 0h39" stroke="#fffef0" stroke-width="5" stroke-linecap="round"/></g>\n<g opacity=".52">\n<g transform=" translate(877.3000 69.0000) scale(0.650000)"><path d="M18 0Q20 17 36 20Q20 23 18 40Q15 23 0 20Q15 17 18 0" fill="#21835b"/></g>\n<g transform=" translate(1118.3000 400.0000) scale(0.900000)"><path d="M18 0Q20 17 36 20Q20 23 18 40Q15 23 0 20Q15 17 18 0" fill="#21835b"/></g>\n<g transform=" translate(121.2000 432.0000) scale(0.600000)"><path d="M18 0Q20 17 36 20Q20 23 18 40Q15 23 0 20Q15 17 18 0" fill="#21835b"/></g>\n<g transform=" translate(59.0000 138.1111) scale(0.444444)"><path d="M18 0Q20 17 36 20Q20 23 18 40Q15 23 0 20Q15 17 18 0" fill="#21835b"/></g>\n<g transform=" translate(1137.0000 131.1111) scale(0.444444)"><path d="M18 0Q20 17 36 20Q20 23 18 40Q15 23 0 20Q15 17 18 0" fill="#21835b"/></g>\n<g transform=" translate(677.1000 497.0000) scale(0.550000)"><path d="M18 0Q20 17 36 20Q20 23 18 40Q15 23 0 20Q15 17 18 0" fill="#21835b"/></g>\n<g transform=" translate(430.0000 494.2778) scale(0.361111)"><path d="M18 0Q20 17 36 20Q20 23 18 40Q15 23 0 20Q15 17 18 0" fill="#21835b"/></g>\n</g>\n<g transform="translate(0 470) scale(.833333 .65)">\n<g transform=" translate(0.0000 0.0000) scale(1.000000)">\n <path d="M0 16L48 16v41h31V29h33v34h22v17h24V58h30v35h16V82h37v28h26V99h33v31h51v26h42v50H0Z" fill="#75c7a2"/>\n <g fill="#38755e"><path d="M18 34h12v12H18zm0 23h12v12H18zm71-14h12v12H89zm0 24h12v12H89zm80 3h9v9h-9zm48 27h10v10h-10zm57 13h7v7h-7z"/></g>\n <path d="M0 88Q174 69 437 216L0 267Z" fill="#084332"/>\n <g transform=" translate(70.0000 47.8000) scale(1.133333)">\n <path d="M10 26h44v33H10z" fill="#edb579"/>\n <path d="M8 26h33v33H8z" fill="#ffefbf"/>\n <path d="M4 26L21 5h19l18 21Z" fill="#e96742"/>\n <path d="M12 26L23 8l13 18Z" fill="#ffefbf"/>\n <path d="M16 59V41h10v18" fill="#174735"/>\n <path d="M31 37h7v8h-7zm16 0h5v8h-5z" fill="#38755e"/>\n</g>\n <g transform=" translate(200.0000 92.3000) scale(1.133333)">\n <path d="M10 26h44v33H10z" fill="#edb579"/>\n <path d="M8 26h33v33H8z" fill="#ffefbf"/>\n <path d="M4 26L21 5h19l18 21Z" fill="#e96742"/>\n <path d="M12 26L23 8l13 18Z" fill="#ffefbf"/>\n <path d="M16 59V41h10v18" fill="#174735"/>\n <path d="M31 37h7v8h-7zm16 0h5v8h-5z" fill="#38755e"/>\n</g>\n <g transform=" translate(260.6667 118.0000) scale(0.777778)">\n <path d="M10 26h44v33H10z" fill="#edb579"/>\n <path d="M8 26h33v33H8z" fill="#ffefbf"/>\n <path d="M4 26L21 5h19l18 21Z" fill="#e96742"/>\n <path d="M12 26L23 8l13 18Z" fill="#ffefbf"/>\n <path d="M16 59V41h10v18" fill="#174735"/>\n <path d="M31 37h7v8h-7zm16 0h5v8h-5z" fill="#38755e"/>\n</g>\n <path d="M0 95Q180 97 456 239H0Z" fill="#89cf79"/>\n <g fill="#439b61"><path d="M0 117Q225 155 406 227L0 240Z"/><ellipse cx="39" cy="66" rx="18" ry="49"/><ellipse cx="169" cy="109" rx="20" ry="33"/><ellipse cx="318" cy="161" rx="8" ry="24"/></g>\n <path d="M38 117V72m131 69v-30m149 71v-18" stroke="#154433" stroke-width="4" stroke-linecap="round"/>\n</g>\n<g transform="translate(1440 0) scale(-1 1) translate(0.0000 0.0000) scale(1.000000)">\n <path d="M0 16L48 16v41h31V29h33v34h22v17h24V58h30v35h16V82h37v28h26V99h33v31h51v26h42v50H0Z" fill="#75c7a2"/>\n <g fill="#38755e"><path d="M18 34h12v12H18zm0 23h12v12H18zm71-14h12v12H89zm0 24h12v12H89zm80 3h9v9h-9zm48 27h10v10h-10zm57 13h7v7h-7z"/></g>\n <path d="M0 88Q174 69 437 216L0 267Z" fill="#084332"/>\n <g transform=" translate(70.0000 47.8000) scale(1.133333)">\n <path d="M10 26h44v33H10z" fill="#edb579"/>\n <path d="M8 26h33v33H8z" fill="#ffefbf"/>\n <path d="M4 26L21 5h19l18 21Z" fill="#e96742"/>\n <path d="M12 26L23 8l13 18Z" fill="#ffefbf"/>\n <path d="M16 59V41h10v18" fill="#174735"/>\n <path d="M31 37h7v8h-7zm16 0h5v8h-5z" fill="#38755e"/>\n</g>\n <g transform=" translate(200.0000 92.3000) scale(1.133333)">\n <path d="M10 26h44v33H10z" fill="#edb579"/>\n <path d="M8 26h33v33H8z" fill="#ffefbf"/>\n <path d="M4 26L21 5h19l18 21Z" fill="#e96742"/>\n <path d="M12 26L23 8l13 18Z" fill="#ffefbf"/>\n <path d="M16 59V41h10v18" fill="#174735"/>\n <path d="M31 37h7v8h-7zm16 0h5v8h-5z" fill="#38755e"/>\n</g>\n <g transform=" translate(260.6667 118.0000) scale(0.777778)">\n <path d="M10 26h44v33H10z" fill="#edb579"/>\n <path d="M8 26h33v33H8z" fill="#ffefbf"/>\n <path d="M4 26L21 5h19l18 21Z" fill="#e96742"/>\n <path d="M12 26L23 8l13 18Z" fill="#ffefbf"/>\n <path d="M16 59V41h10v18" fill="#174735"/>\n <path d="M31 37h7v8h-7zm16 0h5v8h-5z" fill="#38755e"/>\n</g>\n <path d="M0 95Q180 97 456 239H0Z" fill="#89cf79"/>\n <g fill="#439b61"><path d="M0 117Q225 155 406 227L0 240Z"/><ellipse cx="39" cy="66" rx="18" ry="49"/><ellipse cx="169" cy="109" rx="20" ry="33"/><ellipse cx="318" cy="161" rx="8" ry="24"/></g>\n <path d="M38 117V72m131 69v-30m149 71v-18" stroke="#154433" stroke-width="4" stroke-linecap="round"/>\n</g>\n<path d="M0 127Q180 135 403 204Q521 161 646 191T929 190Q1010 173 1096 181Q1362 111 1440 139V280H0Z" fill="#247e5b"/>\n<path d="M0 153Q426 187 647 220Q948 251 1440 158V280H0Z" fill="#0c4836"/>\n<path d="M0 253Q324 209 720 212Q1180 205 1440 237V280H0Z" fill="#0c4836"/>\n</g>\n<g transform="rotate(-7 141 289) translate(38 176) scale(0.655)">\n <g transform=" translate(261.8000 53.0000) scale(0.900000)"><path d="M18 0Q20 17 36 20Q20 23 18 40Q15 23 0 20Q15 17 18 0" fill="#21835b"/></g>\n <g transform=" translate(282.4500 28.0000) scale(0.475000)"><path d="M18 0Q20 17 36 20Q20 23 18 40Q15 23 0 20Q15 17 18 0" fill="#21835b"/></g>\n <g stroke="#061d17" stroke-linecap="round" stroke-linejoin="round" fill="none">\n  <g stroke-width="10"><path d="M101 133Q39 159 46 93M249 140Q280 137 298 175M134 196Q126 243 77 239M194 198Q220 243 260 213"/><path stroke-width="5" stroke="#061d17" d="M101 133Q39 159 46 93M249 140Q280 137 298 175M134 196Q126 243 77 239M194 198Q220 243 260 213"/></g>\n  <g transform="rotate(-6 40 88) translate(3.0000 38.3421) scale(0.828947)">\n <g stroke="#061d17" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round" fill="#fff5dc">\n <path d="M40 68C32 65 20 62 16 51L4 33C-2 20 11 16 21 30L15 13C11-1 28-1 33 13L39 27L40 12C42-2 57 0 56 15L55 36C68 20 78 31 70 43L60 62L60 68Z"/>\n <path d="M55 36Q41 36 39 47" fill="none"/>\n <rect x="31" y="62" rx="6" width="36" height="13" transform="rotate(8 50 69)"/>\n </g>\n</g>\n  <g transform="rotate(150 295 190) translate(270.0000 165.6842) scale(0.657895)">\n <g stroke="#061d17" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round" fill="#fff5dc">\n <path d="M40 68C32 65 20 62 16 51L4 33C-2 20 11 16 21 30L15 13C11-1 28-1 33 13L39 27L40 12C42-2 57 0 56 15L55 36C68 20 78 31 70 43L60 62L60 68Z"/>\n <path d="M55 36Q41 36 39 47" fill="none"/>\n <rect x="31" y="62" rx="6" width="36" height="13" transform="rotate(8 50 69)"/>\n </g>\n</g>\n  <g transform="translate(88 228) rotate(18) scale(-1 1) translate(0.0000 0.2000) scale(1.012500)">\n <g stroke="#061d17" stroke-linejoin="round" stroke-width="3.4">\n <path d="M7 9Q12-4 30 4L44 14Q69 4 76 30Q65 43 24 42L5 36Z" fill="#df633e"/>\n <path d="M4 30Q42 38 76 27L78 36Q53 49 4 40Z" fill="#fff5dc"/>\n <path d="M44 11l-6 7m-3-10-6 8" stroke="#fff5dc" fill="none" stroke-linecap="round"/>\n </g>\n</g>\n  <g transform="translate(237 210) rotate(-31) translate(0.0000 0.2000) scale(0.950000)">\n <g stroke="#061d17" stroke-linejoin="round" stroke-width="3.4">\n <path d="M7 9Q12-4 30 4L44 14Q69 4 76 30Q65 43 24 42L5 36Z" fill="#df633e"/>\n <path d="M4 30Q42 38 76 27L78 36Q53 49 4 40Z" fill="#fff5dc"/>\n <path d="M44 11l-6 7m-3-10-6 8" stroke="#fff5dc" fill="none" stroke-linecap="round"/>\n </g>\n</g>\n  <g stroke-width="4.4"><ellipse cx="162" cy="127" rx="95" ry="97" fill="#c98232"/>\n   <path d="M80 79l12 2M72 98l10 2M68 119l13 1M69 141l17 4M76 162l13 3M86 180l20 4M101 201l17 1" stroke-width="3"/>\n   <ellipse cx="175" cy="125" rx="88" ry="97" fill="#ffdd7d"/>\n   <ellipse cx="175" cy="125" rx="71" ry="80" fill="#ffc554" stroke="#d68d26" stroke-width="4"/>\n   <path d="M107 104Q121 37 182 45" stroke="#fff1c6" stroke-width="7"/>\n   <g fill="#061d17" stroke="none"><ellipse cx="155" cy="104" rx="9" ry="19"/><ellipse cx="205" cy="104" rx="9" ry="19"/></g>\n   <path d="M143 143Q175 160 215 134Q212 169 188 175Q159 179 143 143Z" fill="#061d17"/>\n   <path d="M165 166Q176 153 201 165Q185 181 165 166" fill="#fb8e66" stroke="none"/>\n   <path d="M135 147q3-8 12-9M211 130q7 1 10 8" stroke-width="3.6"/>\n   <path d="M133 126h-10m114-4h-10" stroke="#ea8146" stroke-width="9"/>\n  </g>\n  <path d="M61 168l-26 4m28 11-16 6M178 239l-10 22m24-21-3 15" stroke="#21835b" stroke-width="4"/>\n </g>\n</g>\n<g transform="rotate(4 1059 293) translate(949 190) scale(0.655)">\n <g transform=" translate(37.0000 33.4444) scale(0.777778)"><path d="M18 0Q20 17 36 20Q20 23 18 40Q15 23 0 20Q15 17 18 0" fill="#21835b"/></g>\n <g transform=" translate(292.2000 209.0000) scale(0.600000)"><path d="M18 0Q20 17 36 20Q20 23 18 40Q15 23 0 20Q15 17 18 0" fill="#21835b"/></g>\n <g stroke="#061d17" fill="none" stroke-linecap="round" stroke-linejoin="round">\n <path d="M85 135Q30 130 28 185M242 102Q279 104 290 65M117 170Q109 221 76 215M194 170Q198 226 240 238" stroke-width="10"/><path stroke-width="5" stroke="#061d17" d="M85 135Q30 130 28 185M242 102Q279 104 290 65M117 170Q109 221 76 215M194 170Q198 226 240 238"/>\n <g transform="rotate(219 30 191) translate(4.0000 165.1579) scale(0.671053)">\n <g stroke="#061d17" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round" fill="#fff5dc">\n <path d="M40 68C32 65 20 62 16 51L4 33C-2 20 11 16 21 30L15 13C11-1 28-1 33 13L39 27L40 12C42-2 57 0 56 15L55 36C68 20 78 31 70 43L60 62L60 68Z"/>\n <path d="M55 36Q41 36 39 47" fill="none"/>\n <rect x="31" y="62" rx="6" width="36" height="13" transform="rotate(8 50 69)"/>\n </g>\n</g>\n <g transform="rotate(24 289 36) translate(259.0000 4.3947) scale(0.802632)">\n <g stroke="#061d17" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round" fill="#fff5dc">\n <path d="M40 68C32 65 20 62 16 51L4 33C-2 20 11 16 21 30L15 13C11-1 28-1 33 13L39 27L40 12C42-2 57 0 56 15L55 36C68 20 78 31 70 43L60 62L60 68Z"/>\n <path d="M55 36Q41 36 39 47" fill="none"/>\n <rect x="31" y="62" rx="6" width="36" height="13" transform="rotate(8 50 69)"/>\n </g>\n</g>\n <g transform="translate(94 214) rotate(28) scale(-1 1) translate(0.0000 0.0000) scale(1.000000)">\n <g stroke="#061d17" stroke-linejoin="round" stroke-width="3.4">\n <path d="M7 9Q12-4 30 4L44 14Q69 4 76 30Q65 43 24 42L5 36Z" fill="#df633e"/>\n <path d="M4 30Q42 38 76 27L78 36Q53 49 4 40Z" fill="#fff5dc"/>\n <path d="M44 11l-6 7m-3-10-6 8" stroke="#fff5dc" fill="none" stroke-linecap="round"/>\n </g>\n</g>\n <g transform="translate(222 222) rotate(-6) translate(0.0000 0.1000) scale(0.975000)">\n <g stroke="#061d17" stroke-linejoin="round" stroke-width="3.4">\n <path d="M7 9Q12-4 30 4L44 14Q69 4 76 30Q65 43 24 42L5 36Z" fill="#df633e"/>\n <path d="M4 30Q42 38 76 27L78 36Q53 49 4 40Z" fill="#fff5dc"/>\n <path d="M44 11l-6 7m-3-10-6 8" stroke="#fff5dc" fill="none" stroke-linecap="round"/>\n </g>\n</g>\n <g stroke-width="4.5">\n  <path d="M46 97Q91 57 163 73T260 56L286 162Q244 207 171 187Q112 176 74 213Z" fill="#4f9a61"/>\n  <path d="M44 86Q91 46 163 62T258 45L284 151Q245 194 171 176Q112 165 72 202Z" fill="#a6dfa1"/>\n  <path d="M66 91Q80 94 85 80Q119 66 164 76Q203 86 236 73Q238 84 250 80L265 140Q248 141 248 151Q224 169 175 162Q132 152 96 170Q94 160 83 163Z" stroke="#478956" stroke-width="3.5"/>\n  <ellipse cx="163" cy="119" rx="47" ry="50" fill="#d7f0b5" stroke="#539a64" stroke-width="3.6"/>\n  <g fill="#061d17" stroke="none"><ellipse cx="139" cy="106" rx="7.5" ry="15"/><ellipse cx="177" cy="104" rx="7.5" ry="15"/></g>\n  <path d="M132 133Q159 155 187 130" stroke-width="5"/>\n  <path d="M129 138l6-10m48-1 8 7" stroke-width="3.6"/>\n  <path d="M96 118l2 6m134-15 2 6" stroke="#418354" stroke-width="12"/>\n  <path d="M115 35l-8-14m24 13 2-20M265 190l21-9m-16 20 14-3" stroke="#21835b" stroke-width="4"/>\n </g>\n </g>\n</g>\n<g fill="none" transform="translate(428 23) scale(.84)">\n<g transform="rotate(-12 39 40)" stroke-linecap="round" stroke-linejoin="round">\n<path d="M35 6C17 6 4 20 4 40S17 74 35 74H45C62 74 75 59 75 40S62 6 45 6Z" fill="#E69B27" stroke="#092D22" stroke-width="4"/>\n<path d="M9 22L21 22M6 30H16M5 39H16M6 48H17M10 57H21M16 65H26" stroke="#71380C" stroke-width="2.6"/>\n<ellipse cx="45" cy="40" rx="30" ry="34" fill="#FFE992" stroke="#092D22" stroke-width="3.8"/>\n<ellipse cx="45" cy="40" rx="24" ry="27" fill="#FFC647" stroke="#D98412" stroke-width="2.7"/>\n<path d="M21 32C23 21 32 11 44 11" stroke="#FFFCE3" stroke-width="4"/>\n<path d="M30 54Q46 73 62 53" stroke="#FFE994" stroke-width="3.5"/>\n<path d="M34 29H29V50H34M56 29H61V50H56" stroke="#103223" stroke-width="3.6"/>\n<path d="M40 34v4M50 34v4" stroke="#103223" stroke-width="4.5"/>\n<path d="M37.5 44Q45 54 52.5 44" stroke="#103223" stroke-width="3.6"/>\n</g>\n<path d="M66 1Q67 12 77 13Q67 15 66 25Q64 15 55 13Q64 12 66 1Z" fill="#FFF8DA" stroke="#103223" stroke-width="2" stroke-linejoin="round"/>\n</g>\n<g font-family="\'Avenir Next\',Avenir,\'Trebuchet MS\',sans-serif" font-weight="900" fill="#07382a" text-anchor="middle">\n<text x="640" y="69" font-size="34" letter-spacing="-1.4" textLength="265" lengthAdjust="spacingAndGlyphs">Money Brackets</text>';
const textMeter = document.createElement("canvas").getContext("2d");
export function social(data, choice) {
  const { rows, u, ed } = data,
    unit = names[u].toLowerCase();
  const guess = choice ? choice.toLowerCase() + " class" : "";
  const intro = guess
    ? "I thought I was " + guess + "."
    : "How does my " + unit + " compare?";
  const outputs = rows.map(
    (r) =>
      r.b +
      (r.name
        ? " in " + r.name
        : { l: " locally", n: " nationally", w: " worldwide" }[r.k]) +
      ".",
  );
  const description = "aw".includes(u) ? "Our household " + unit : "My " + unit;
  const alt =
    (guess ? intro + " " + description + "? " : description + ". ") +
    outputs.join(" ") +
    " Try it yourself. Money Brackets · " +
    ed;
  function line(
    text,
    y,
    size,
    max,
    weight = 900,
    color = "#07382a",
    x = 600,
    spacing = -0.029,
  ) {
    textMeter.font =
      weight + " " + size + 'px "Avenir Next",Avenir,"Trebuchet MS",sans-serif';
    const w = textMeter.measureText(text).width + text.length * spacing * size;
    size = Math.min(size, (size * max) / w);
    return (
      '<text x="' +
      x +
      '" y="' +
      y +
      '" font-size="' +
      size +
      '" font-weight="' +
      weight +
      '" letter-spacing="' +
      spacing +
      'em" fill="' +
      color +
      '">' +
      text.replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
      "</text>"
    );
  }
  const subject = guess ? guess + "." : unit + "?";
  const label = guess
    ? description + "?"
    : "My estimated " + (rows.length === 1 ? "bracket" : "brackets");
  const compact = outputs.join(" ").length < 40 && !rows.some((r) => r.name);
  const body =
    (guess
      ? line(guess ? "I thought I was" : "Where do I land on", 162, 67, 667) +
        line(subject, 253, 83, 678, 900, "#006342") +
        '<path d="M412 279Q531 261 789 277Q642 272 465 280" stroke="#f2ac21" fill="none" stroke-width="6" stroke-linecap="round"/>' +
        line(label, 331, 36, 660, 650, "#144b38", 600, -0.02) +
        (compact
          ? line(outputs.join(" "), 397, 49, 673)
          : outputs
              .map((o, i) =>
                line(o, rows.length === 1 ? 399 : 376 + i * 44, 42, 663),
              )
              .join(""))
      : line(description, 158, 40, 683, 700) +
        outputs
          .map((o, i) =>
            line(
              o,
              outputs.length === 1 ? 298 : 254 + 86 * i,
              78,
              672,
              900,
              i === 0 ? "#07382a" : "#006342",
            ),
          )
          .join("") +
        '<path d="M377 376 Q570 351 833 373Q620 367 449 380" stroke="#f2ac21" fill="none" stroke-width="7" stroke-linecap="round"/>') +
    '<rect x="385" y="461" width="430" height="80" rx="24" fill="#092f22"/><rect x="385" y="453" width="430" height="80" rx="24" fill="#ffce54" stroke="#092f22" stroke-width="4"/>' +
    line("Try it yourself", 505, 39, 323, 900, "#07382a", 574) +
    '<path d="M732 492h34m-12-12 12 12-12 12" fill="none" stroke="#07382a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
    line(
      "Self-reported  ·  Estimate  ·  " + ed,
      582,
      22,
      530,
      650,
      "#07382a",
      600,
      -0.01,
    );
  const svg = illustration + body + "</g></svg>";
  return {
    alt,
    url: "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg),
  };
}
