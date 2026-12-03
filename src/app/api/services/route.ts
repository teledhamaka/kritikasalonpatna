// src/app/api/services/route.ts
// All service catalogues in one response. Imported (bundled) instead of read with fs:
// on serverless hosts public/ is not on the function's filesystem, so the old
// fs.readFile version silently returned empty arrays.
import { NextResponse } from 'next/server';
import makeup from '../../../../public/makeup_services.json';
import hair from '../../../../public/hair_services.json';
import nails from '../../../../public/nail_services.json';
import skin from '../../../../public/skin_services.json';
import combo from '../../../../public/combo_services.json';

export async function GET() {
  return NextResponse.json(
    { makeup, hair, nails, skin, combo },
    { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } },
  );
}
