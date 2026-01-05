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
          borderRadius: 128,
          fontSize: 320,
          lineHeight: 1,
        }}
      >
        👶
      </div>
    ),
    { width: 512, height: 512 }
  )
}


