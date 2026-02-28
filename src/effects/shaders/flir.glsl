uniform sampler2D colorTexture;
in vec2 v_textureCoordinates;
out vec4 fragColor;

void main() {
    vec2 uv = v_textureCoordinates;
    vec4 baseColor = texture(colorTexture, uv);
    
    // Luminance
    float lum = dot(baseColor.rgb, vec3(0.299, 0.587, 0.114));
    
    // Thermal palette: black -> blue -> purple -> yellow -> white
    vec3 thermal;
    if (lum < 0.25) {
        thermal = mix(vec3(0.0, 0.0, 0.1), vec3(0.2, 0.0, 0.6), lum * 4.0);
    } else if (lum < 0.5) {
        thermal = mix(vec3(0.2, 0.0, 0.6), vec3(0.9, 0.5, 0.0), (lum - 0.25) * 4.0);
    } else if (lum < 0.75) {
        thermal = mix(vec3(0.9, 0.5, 0.0), vec3(1.0, 1.0, 0.2), (lum - 0.5) * 4.0);
    } else {
        thermal = mix(vec3(1.0, 1.0, 0.2), vec3(1.0, 1.0, 1.0), (lum - 0.75) * 4.0);
    }
    
    // Slight bloom
    thermal *= 1.1;
    
    // Vignette
    vec2 center = uv - 0.5;
    float dist = length(center);
    float vignette = smoothstep(0.9, 0.4, dist * 1.3);
    thermal *= vignette;
    
    fragColor = vec4(clamp(thermal, 0.0, 1.0), 1.0);
}
