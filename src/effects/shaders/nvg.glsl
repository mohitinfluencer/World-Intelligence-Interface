uniform sampler2D colorTexture;
in vec2 v_textureCoordinates;
out vec4 fragColor;

void main() {
    vec2 uv = v_textureCoordinates;
    vec4 baseColor = texture(colorTexture, uv);
    
    // Convert to grayscale/luminance
    float luminance = dot(baseColor.rgb, vec3(0.299, 0.587, 0.114));
    
    // Tint with green night vision color
    vec3 nvgColor = vec3(0.1, 0.9, 0.2) * luminance * 1.5;
    
    // Noise
    float noise = fract(sin(dot(uv.xy * 100.0, vec2(12.9898, 78.233))) * 43758.5453) * 0.1;
    nvgColor += vec3(noise);
    
    // Scanlines
    nvgColor -= sin(uv.y * 600.0) * 0.03;

    fragColor = vec4(clamp(nvgColor, 0.0, 1.0), 1.0);
}
