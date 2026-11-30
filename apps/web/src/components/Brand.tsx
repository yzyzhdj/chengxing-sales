interface BrandProps {
  light?: boolean;
  large?: boolean;
}

export default function Brand({ light = true, large = false }: BrandProps) {
  return (
    <div className={`brand ${large ? 'brand-large' : ''} ${light ? 'brand-light' : ''}`}>
      <svg className="brand-mark" viewBox="0 0 48 48" aria-hidden="true">
        <rect x="2" y="2" width="44" height="44" rx="12" fill="currentColor" />
        <path d="M13 33V20.5L24 14l11 6.5V33h-6.5v-8L24 21.5 19.5 25v8H13Z" fill="white" />
        <path d="M18 34h12" stroke="#72b7ff" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <div className="brand-copy">
        <strong>成兴销售管理系统</strong>
        <span>甘肃成兴信息科技有限公司</span>
      </div>
    </div>
  );
}
