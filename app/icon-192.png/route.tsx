import { ImageResponse } from 'next/og'

export const runtime = 'edge'

export async function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#3b82f6',
          borderRadius: 48,
          fontSize: 120,
          lineHeight: 1,
        }}
      >
        👶
      </div>
    ),
    { width: 192, height: 192 }
  )
}


