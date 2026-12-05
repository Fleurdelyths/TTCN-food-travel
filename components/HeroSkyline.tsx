export default function HeroSkyline() {
  return (
    <div
      className="pointer-events-none select-none w-full overflow-hidden leading-none"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1440 230"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-auto min-h-[115px] sm:min-h-[160px] lg:min-h-[210px] object-cover object-bottom block"
        preserveAspectRatio="xMidYMax slice"
      >
        {/* Mây trắng nhẹ */}
        <path
          d="M40 128C40 118 49 111 60 112C65 101 77 95 90 98C101 90 118 93 124 105C134 105 142 113 142 123C142 125 141 127 140 128H40Z"
          fill="#FFFFFF"
          fillOpacity="0.72"
        />
        <path
          d="M915 86C915 78 923 72 932 73C937 64 948 59 959 62C968 55 982 58 987 68C996 68 1003 75 1003 83C1003 84 1002 85 1001 86H915Z"
          fill="#FFFFFF"
          fillOpacity="0.78"
        />
        <path
          d="M1240 112C1240 105 1246 100 1254 101C1258 93 1268 89 1277 91C1285 85 1297 88 1301 97C1308 97 1314 103 1314 110C1314 111 1313 112 1312 112H1240Z"
          fill="#FFFFFF"
          fillOpacity="0.65"
        />

        {/* Chim bay */}
        <path
          d="M1140 72C1147 67 1154 69 1158 75C1162 69 1169 67 1176 72C1169 72 1162 75 1158 81C1154 75 1147 72 1140 72Z"
          fill="#1C3775"
          fillOpacity="0.7"
        />
        <path
          d="M1185 52C1190 48 1196 50 1199 54C1202 50 1208 48 1213 52C1208 52 1202 54 1199 59C1196 54 1190 52 1185 52Z"
          fill="#1C3775"
          fillOpacity="0.6"
        />
        <path
          d="M270 96C275 92 280 94 283 98C286 94 291 92 296 96C291 96 286 98 283 102C280 98 275 96 270 96Z"
          fill="#1C3775"
          fillOpacity="0.45"
        />

        {/* 1. CHỢ BẾN THÀNH (bên trái) */}
        <g>
          {/* Thân chợ */}
          <rect x="0" y="158" width="118" height="62" fill="#F4CF5B" />
          <polygon points="0,158 18,144 100,144 118,158" fill="#D95338" />
          {/* Tháp đồng hồ trung tâm */}
          <rect x="40" y="114" width="38" height="106" fill="#F9DC78" />
          <polygon points="36,114 59,98 82,114" fill="#C9452C" />
          <rect x="57" y="88" width="4" height="12" fill="#C9452C" />
          {/* Đồng hồ */}
          <circle cx="59" cy="136" r="10" fill="#FFFFFF" stroke="#8C5A2B" strokeWidth="2" />
          <line x1="59" y1="136" x2="59" y2="130" stroke="#1C3775" strokeWidth="1.5" />
          <line x1="59" y1="136" x2="64" y2="136" stroke="#1C3775" strokeWidth="1.5" />
          {/* Cửa vòm */}
          <path d="M46 220V182C46 175 52 170 59 170C66 170 72 175 72 182V220H46Z" fill="#6F4E37" />
          <rect x="12" y="176" width="18" height="24" rx="9" fill="#8D6E48" />
          <rect x="88" y="176" width="18" height="24" rx="9" fill="#8D6E48" />
        </g>

        {/* 2. BƯU ĐIỆN TRUNG TÂM */}
        <g>
          <rect x="122" y="148" width="236" height="72" fill="#F7DC72" />
          <rect x="122" y="142" width="236" height="8" fill="#E3BC44" />
          {/* Mái vòm giữa */}
          <path d="M210 142C210 124 223 114 240 114C257 114 270 124 270 142H210Z" fill="#E7C24E" />
          <circle cx="240" cy="130" r="9" fill="#FFFFFF" stroke="#7A5A2B" strokeWidth="1.8" />
          {/* Cửa sổ vòm */}
          {[138, 164, 190, 276, 302, 328].map((x) => (
            <g key={x}>
              <rect x={x} y="156" width="14" height="22" rx="7" fill="#3E7C59" />
              <rect x={x} y="186" width="14" height="26" rx="7" fill="#3E7C59" />
            </g>
          ))}
          <path d="M225 220V178C225 169 232 162 240 162C248 162 255 169 255 178V220H225Z" fill="#5A4634" />
        </g>

        {/* 3. NHÀ HÁT THÀNH PHỐ */}
        <g>
          <rect x="366" y="154" width="166" height="66" fill="#F3EFE6" />
          <polygon points="362,154 449,126 536,154" fill="#E1D8C8" />
          <rect x="415" y="138" width="68" height="82" fill="#FAF7F0" />
          <path d="M430 220V172C430 160 439 152 449 152C459 152 468 160 468 172V220H430Z" fill="#6D6358" />
          <path d="M424 140C424 126 435 118 449 118C463 118 474 126 474 140H424Z" fill="#D5CBB8" />
          {[378, 396, 488, 506].map((x) => (
            <rect key={x} x={x} y="166" width="10" height="32" rx="5" fill="#7D7368" />
          ))}
        </g>

        {/* 4. NHÀ THỜ ĐỨC BÀ */}
        <g>
          {/* Thân nhà thờ */}
          <rect x="540" y="142" width="96" height="78" fill="#D45B3E" />
          {/* 2 tháp chuông */}
          <rect x="546" y="96" width="24" height="124" fill="#DC6648" />
          <rect x="606" y="96" width="24" height="124" fill="#DC6648" />
          <polygon points="544,96 558,56 572,96" fill="#B54328" />
          <polygon points="604,96 618,56 632,96" fill="#B54328" />
          {/* Thánh giá */}
          <line x1="558" y1="48" x2="558" y2="57" stroke="#8F301A" strokeWidth="2" />
          <line x1="618" y1="48" x2="618" y2="57" stroke="#8F301A" strokeWidth="2" />
          {/* Cửa hoa hồng */}
          <circle cx="588" cy="158" r="10" fill="#F8E2D4" stroke="#9E3A22" strokeWidth="2" />
          <path d="M578 220V190C578 184 582 180 588 180C594 180 598 184 598 190V220H578Z" fill="#6F2B1D" />
        </g>

        {/* 5. DINH ĐỘC LẬP */}
        <g>
          {/* Thảm cỏ */}
          <rect x="644" y="206" width="186" height="14" fill="#63A355" />
          {/* Khối chính */}
          <rect x="652" y="144" width="170" height="62" fill="#F6F4EE" />
          <rect x="646" y="138" width="182" height="8" fill="#E2DFD5" />
          {/* Lam chắn nắng */}
          {[152, 160, 168, 176].map((y) => (
            <line key={y} x1="664" y1={y} x2="810" y2={y} stroke="#B8B3A6" strokeWidth="2.5" />
          ))}
          {/* Tầng thượng & cờ */}
          <rect x="708" y="120" width="58" height="18" fill="#ECE9E0" />
          <line x1="737" y1="96" x2="737" y2="120" stroke="#7A776E" strokeWidth="2" />
          <polygon points="737,96 753,101 737,106" fill="#D93829" />
          {/* Cây xanh hai bên */}
          <circle cx="652" cy="196" r="12" fill="#4E8B42" />
          <circle cx="822" cy="196" r="12" fill="#4E8B42" />
        </g>

        {/* 6. KHU ĐÔ THỊ HIỆN ĐẠI & LANDMARK 81 */}
        <g>
          {/* Các tòa nhà kính xanh */}
          <rect x="838" y="134" width="38" height="86" fill="#3B8EA5" />
          <rect x="880" y="122" width="44" height="98" fill="#4CA4BC" />
          <rect x="928" y="138" width="36" height="82" fill="#2F7D94" />
          {/* Kẻ kính */}
          {[144, 156, 168, 180, 192, 204].map((y) => (
            <g key={y}>
              <line x1="842" y1={y} x2="872" y2={y} stroke="#A7DFED" strokeOpacity="0.45" strokeWidth="2" />
              <line x1="884" y1={y} x2="920" y2={y} stroke="#BBE8F4" strokeOpacity="0.5" strokeWidth="2" />
              <line x1="932" y1={y} x2="960" y2={y} stroke="#A7DFED" strokeOpacity="0.4" strokeWidth="2" />
            </g>
          ))}

          {/* Landmark 81 */}
          <rect x="984" y="114" width="56" height="106" fill="#2A7A9C" />
          <rect x="992" y="76" width="40" height="144" fill="#368FB3" />
          <rect x="1000" y="42" width="24" height="178" fill="#48A5C9" />
          <rect x="1008" y="20" width="8" height="200" fill="#63BCE0" />
          <line x1="1012" y1="6" x2="1012" y2="20" stroke="#1C3775" strokeWidth="2" />
          {/* Đường dọc Landmark */}
          <line x1="1006" y1="42" x2="1006" y2="220" stroke="#BBE8F4" strokeOpacity="0.45" strokeWidth="1.5" />
          <line x1="1018" y1="42" x2="1018" y2="220" stroke="#BBE8F4" strokeOpacity="0.45" strokeWidth="1.5" />
        </g>

        {/* 7. CỤM KIẾN TRÚC BÊN PHẢI & CỜ ĐỎ SAO VÀNG */}
        <g>
          {/* Tháp trắng cách điệu */}
          <polygon points="1056,220 1110,126 1164,220" fill="#F2F6FB" />
          <polygon points="1072,220 1110,150 1148,220" fill="#DDE8F3" />
          <polygon points="1090,220 1110,176 1130,220" fill="#FFFFFF" />

          {/* Lá cờ đỏ */}
          <line x1="1176" y1="154" x2="1176" y2="220" stroke="#5A6B7C" strokeWidth="2.5" />
          <path d="M1176 154H1208L1203 164L1208 174H1176V154Z" fill="#DA251D" />
          <circle cx="1191" cy="164" r="3.5" fill="#FFCD00" />

          {/* Tòa nhà hành chính hiện đại */}
          <rect x="1220" y="106" width="220" height="114" fill="#D9D7CE" />
          <rect x="1220" y="98" width="220" height="10" fill="#C4B68A" />
          <rect x="1250" y="138" width="160" height="82" fill="#8C99A6" />
          <rect x="1272" y="156" width="116" height="64" fill="#5D6B78" />
          {/* Cửa kính */}
          {[118, 126].map((y) => (
            <line key={y} x1="1234" y1={y} x2="1426" y2={y} stroke="#7B8894" strokeWidth="2.5" />
          ))}
        </g>

        {/* Hàng cây xanh ven đường */}
        {[15, 130, 358, 534, 638, 832, 972, 1052, 1212, 1425].map((cx) => (
          <g key={cx}>
            <circle cx={cx} cy="212" r="9" fill="#5CA449" />
            <circle cx={cx + 7} cy="215" r="7" fill="#4A8B3B" />
          </g>
        ))}

        {/* Đường chân trời */}
        <rect x="0" y="218" width="1440" height="12" fill="#7D91A1" />
      </svg>
    </div>
  );
}
