// 着色省时，画面不变。公式就是 three.js 标准材质的那一套（GGX 高光加漫反射），只是：
// 一、背着光、在光圈外的面先判断再算，原来是整套算完再乘以零；二、几盏灯共用的部分（视线、粗糙度）只算一次，最后一起乘颜色
import * as T from 'three';
const C = T.ShaderChunk, k = 'lights_fragment_begin', LIT = 'directLight.visible && dot( geometryNormal, directLight.direction ) > 0.0'; let s = C[k], n = 0;
const PLAIN = '#if defined( STANDARD ) && ! defined( PHYSICAL ) && ! defined( USE_CLEARCOAT ) && ! defined( USE_SHEEN )';
s = s.replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \)/g, `directLight.color *= ( ${LIT} && receiveShadow )`).replace(/^(\s*)(RE_Direct\( directLight,.*\);)/gm, (m, a, b) => { n++; return `${a}if ( ${LIT} ) {\n${PLAIN}\n lamp( directLight.direction, directLight.color );\n#else\n ${b}\n#endif\n}`; });
// 厅里的灯是固定的几种：一盏带影子的主灯、几盏同色的补光、几盏同色的点光。这种情况用下面更省的写法：同色的灯先只累加亮度，最后乘一次颜色；
// 距离只开一次方，衰减的乘方直接用距离平方算。结果和逐盏算一样。别的灯光组合照旧走原来的循环
const HALL = PLAIN + '\n#if NUM_SPOT_LIGHTS > 1 && NUM_POINT_LIGHTS > 0 && NUM_POINT_LIGHT_SHADOWS == 0 && NUM_SPOT_LIGHT_SHADOWS < 2 && NUM_SPOT_LIGHT_MAPS == 0 && NUM_SUN_LIGHTS == 0 && NUM_DIR_LIGHTS == 0 && NUM_RECT_AREA_LIGHTS == 0\n#define HALL_LIGHTS\n#endif\n#endif\n';
// 灯都算完以后，把累加的量乘上材质颜色。gW 累加同色的一组灯：高光、高光乘菲涅耳、漫反射、漫反射乘菲涅耳
const one = s.indexOf('IncidentLight directLight;'), end = s.indexOf('#if defined( RE_IndirectDiffuse )');
if (n && one > 0 && end > one) {
  C[k] = s.slice(0, one) + `${PLAIN}
	gV = geometryViewDir; gN = geometryNormal; gNVr = dot( gN, gV ); gNV = saturate( gNVr ); gA2 = pow2( pow2( max( material.roughness, 0.045 ) ) ); gGV = sqrt( gA2 + ( 1.0 - gA2 ) * gNV * gNV );
#endif
#ifdef HALL_LIGHTS
	{
		vec3 L; float w = reach( spotLights[ 0 ].position - geometryPosition, spotLights[ 0 ].direction, spotLights[ 0 ].coneCos, spotLights[ 0 ].penumbraCos, spotLights[ 0 ].distance, spotLights[ 0 ].decay, L ), nl = dot( gN, L );
		if ( w > 0.0 && nl > 0.0 ) {
			#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
			if ( receiveShadow ) w *= getShadow( spotShadowMap[ 0 ], spotLightShadows[ 0 ].shadowMapSize, spotLightShadows[ 0 ].shadowIntensity, spotLightShadows[ 0 ].shadowBias, spotLightShadows[ 0 ].shadowRadius, vSpotLightCoord[ 0 ] );
			#endif
			glow( L, nl, w ); tint( spotLights[ 0 ].color );
		}
		#pragma unroll_loop_start
		for ( int i = 1; i < NUM_SPOT_LIGHTS; i ++ ) {
			w = reach( spotLights[ i ].position - geometryPosition, spotLights[ i ].direction, spotLights[ i ].coneCos, spotLights[ i ].penumbraCos, spotLights[ i ].distance, spotLights[ i ].decay, L ); nl = dot( gN, L );
			if ( w > 0.0 && nl > 0.0 ) glow( L, nl, w * spotLights[ i ].color.g );
		}
		#pragma unroll_loop_end
		tint( spotLights[ 1 ].color / max( spotLights[ 1 ].color.g, 1e-6 ) );
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
			w = reach( pointLights[ i ].position - geometryPosition, pointLights[ i ].distance, pointLights[ i ].decay, L ); nl = dot( gN, L );
			if ( nl > 0.0 ) glow( L, nl, w * pointLights[ i ].color.g );
		}
		#pragma unroll_loop_end
		tint( pointLights[ 0 ].color / max( pointLights[ 0 ].color.g, 1e-6 ) );
	}
#else
` + s.slice(one, end) + `#endif
${PLAIN}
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
${HALL}
#ifdef HALL_LIGHTS
vec4 gW = vec4( 0.0 );
float fade( const in float r2, const in float far, const in float decay ) { float q = r2 / ( far * far ), k = saturate( 1.0 - q * q ); return k * k * min( exp2( - 0.5 * decay * log2( r2 ) ), 100.0 ); }
float reach( const in vec3 v, const in float far, const in float decay, out vec3 L ) { float r2 = dot( v, v ); L = v * inversesqrt( r2 ); return fade( r2, far, decay ); }
float reach( const in vec3 v, const in vec3 dir, const in float a, const in float b, const in float far, const in float decay, out vec3 L ) { float r2 = dot( v, v ); L = v * inversesqrt( r2 ); float c = saturate( ( dot( L, dir ) - a ) / ( b - a ) ); return c * c * ( 3.0 - 2.0 * c ) * fade( r2, far, decay ); }
void glow( const in vec3 L, const in float nl, const in float w ) {
	float m = max( 2.0 + 2.0 * dot( L, gV ), 1e-6 ), r = inversesqrt( m ), nh = saturate( ( nl + gNVr ) * r ), vh = min( 0.5 * m * r, 1.0 );
	float f = exp2( ( - 5.55473 * vh - 6.98316 ) * vh ), d = nh * nh * ( gA2 - 1.0 ) + 1.0, e = nl * w;
	float s = e * gA2 / ( max( nl * gGV + gNV * sqrt( gA2 + ( 1.0 - gA2 ) * nl * nl ), EPSILON ) * d * d );
	gW += vec4( s, s * f, e, e * f );
}
void tint( const in vec3 c ) { gS0 += c * ( ( gW.x - gW.y ) * 0.5 * RECIPROCAL_PI ); gS1 += c * ( gW.y * 0.5 * RECIPROCAL_PI ); gD += c * gW.z; gD1 += c * gW.w; gW = vec4( 0.0 ); }
#endif
`;
} else console.warn('three.js lighting code changed; fast shading not installed');
