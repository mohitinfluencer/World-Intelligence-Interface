uniform sampler2D colorTexture;
in vec2 v_textureCoordinates;
out vec4 fragColor;

void main() {
    vec2 uv = v_textureCoordinates;
    
    // Slight chromatic aberration
    float r = texture(colorTexture, uv + vec2(0.002, 0.0)).r;
    float g = texture(colorTexture, uv).g;
    float b = texture(colorTexture, uv - vec2(0.002, 0.0)).b;
    
    vec3 color = vec3(r, g, b);
    
    // Scanlines
    float scanline = sin(uv.y * 800.0) * 0.04;
    color -= scanline;
    
    // Vignette
    vec2 center = uv - 0.5;
    float dist = length(center);
    float vignette = smoothstep(0.8, 0.5, dist * 1.5);
    color *= vignette;
    
    fragColor = vec4(color, 1.0);
}
