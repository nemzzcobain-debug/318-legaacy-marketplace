import Image from 'next/image'

interface MakerFaceProps {
  name: string
  avatar?: string | null
  sizes: string
  alt?: string
  priority?: boolean
}

/** Photo du beatmaker, ou son initiale en grand s'il n'en a pas. */
export default function MakerFace({ name, avatar, sizes, alt = '', priority }: MakerFaceProps) {
  return (
    <span className="art">
      {avatar ? (
        <Image src={avatar} alt={alt} fill sizes={sizes} priority={priority} />
      ) : (
        <span className="ini" aria-hidden="true">
          {name.trim().charAt(0).toUpperCase()}
        </span>
      )}
    </span>
  )
}
