import { Link } from 'react-router-dom'

export default function Logo() {
  return (
    <Link to="/" className="sign" aria-label="Upside Down Chess home">
      <h1><span className="up">Upside</span> <span className="down">Down</span><span className="chess">Chess</span></h1>
    </Link>
  )
}
