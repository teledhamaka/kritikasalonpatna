import sharp from 'sharp';
import { glob } from 'glob';
import path from 'path';
import fs from 'fs';

const inputDir = 'public/images';
const outputDir = 'public/images/optimized';

// Create directory if it doesn't exist
if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
}

async function optimize() {
    console.log("🖼️  Optimizing images for web performance...");

    // Find all jpg, jpeg, and png files
    const images = await glob(`${inputDir}/**/*.{jpg,jpeg,png}`);

    for (const img of images) {
        const filename = path.basename(img);
        const name = path.parse(filename).name;

        console.log(`Optimizing: ${filename}`);

        // 1. Convert to WebP
        await sharp(img)
            .webp({ quality: 75, progressive: true })
            .toFile(path.join(outputDir, `${name}.webp`));

        // 2. Create AVIF
        await sharp(img)
            .avif({ quality: 65 })
            .toFile(path.join(outputDir, `${name}.avif`));

        // 3. Create placeholder blur
        await sharp(img)
            .resize(20)
            .webp({ quality: 20 })
            .blur(5)
            .toFile(path.join(outputDir, `${name}-blur.webp`));
    }

    console.log("✅ Image optimization complete!");
}

optimize().catch(err => console.error("❌ Error:", err));