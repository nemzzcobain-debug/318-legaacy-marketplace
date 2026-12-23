export type AccountRole = 'ARTIST' | 'PRODUCER'

interface RoleChoiceProps {
  value: AccountRole
  onChange: (role: AccountRole) => void
  fr: boolean
}

export default function RoleChoice({ value, onChange, fr }: RoleChoiceProps) {
  const roles: { id: AccountRole; title: string; detail: string }[] = [
    {
      id: 'ARTIST',
      title: fr ? 'J’achète des beats' : 'I buy beats',
      detail: fr ? 'Miser, acheter, suivre des beatmakers' : 'Bid, buy, follow beatmakers',
    },
    {
      id: 'PRODUCER',
      title: fr ? 'Je vends mes beats' : 'I sell my beats',
      detail: fr
        ? 'L’équipe 318 valide ton profil avant ta première vente'
        : 'The 318 team approves your profile before your first sale',
    },
  ]
  return (
    <div role="group" aria-label={fr ? 'Ton profil' : 'Your profile'} style={{ marginTop: 20 }}>
      {roles.map(({ id, title, detail }) => (
        <button
          key={id}
          type="button"
          className="li"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
        >
          <span>
            <b>{title}</b>
            <small>{detail}</small>
          </span>
        </button>
      ))}
    </div>
  )
}
