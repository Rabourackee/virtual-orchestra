// 着色省时，画面不变。公式就是 three.js 标准材质的那一套（GGX 高光加漫反射），只是：
// 一、背着光、在光圈外的面先判断再算，原来是整套算完再乘以零；二、几盏灯共用的部分（视线、粗糙度）只算一次，最后一起乘颜色
import * as T from 'three';
const C = T.ShaderChunk, k = 'lights_fragment_begin', LIT = 'directLight.visible && dot( geometryNormal, directLight.direction ) > 0.0'; let s = C[k], n = 0;
const PLAIN = '#if defined( STANDARD ) && ! defined( PHYSICAL ) && ! defined( USE_CLEARCOAT ) && ! defined( USE_SHEEN )';
s = s.replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \)/g, `directLight.color *= ( ${LIT} && receiveShadow )`).replace(/^(\s*)(RE_Direct\( directLight,.*\);)/gm, (m, a, b) => { n++; return `${a}if ( ${LIT} ) {\n${PLAIN}\n lamp( directLight.direction, directLight.color );\n#else\n ${b}\n#endif\n}`; });
// 灯都算完以后，把累加的量乘上材质颜色
const one = s.indexOf('IncidentLight directLight;'), end = s.indexOf('#if defined( RE_IndirectDiffuse )');
if (n && one > 0 && end > one) {
  C[k] = s.slice(0, one) + `${PLAIN}
	gV = geometryViewDir; gN = geometryNormal; gNVr = dot( gN, gV ); gNV = saturate( gNVr ); gA2 = pow2( pow2( max( material.roughness, 0.045 ) ) ); gGV = sqrt( gA2 + ( 1.0 - gA2 ) * gNV * gNV );
#endif
` + s.slice(one, end) + `${PLAIN}
	reflectedLight.directSpecular += ( material.specularColorBlended * gS0 + material.specularF90 * gS1 ) * material.multiScatteringCompensation;
	reflectedLight.directDiffuse += ( gD - material.specularColor * ( gD - gD1 ) - material.specularF90 * gD1 ) * BRDF_Lambert( material.diffuseContribution );
#endif
` + s.slice(end);
  C.lights_physical_pars_fragment += `
${PLAIN}
vec3 gV, gN, gS0 = vec3( 0.0 ), gS1 = vec3( 0.0 ), gD = vec3( 0.0 ), gD1 = vec3( 0.0 ); float gNV, gNVr, gA2, gGV;
void lamp( const in vec3 L, const in vec3 color ) {
	float nl = saturate( dot( gN, L ) ), m = max( 2.0 + 2.0 * dot( L, gV ), 1e-6 ), r = inversesqrt( m ), nh = saturate( ( nl + gNVr ) * r ), vh = saturate( 0.5 * m * r );
	float f = exp2( ( - 5.55473 * vh - 6.98316 ) * vh ), d = nh * nh * ( gA2 - 1.0 ) + 1.0;
	float vd = 0.5 * RECIPROCAL_PI * gA2 / ( max( nl * gGV + gNV * sqrt( gA2 + ( 1.0 - gA2 ) * nl * nl ), EPSILON ) * d * d );
	vec3 e = nl * color; gD += e; gD1 += e * f; e *= vd; gS1 += e * f; gS0 += e * ( 1.0 - f );
}
#endif
`;
} else console.warn('three.js lighting code changed; fast shading not installed');
