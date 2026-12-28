import { useOutletContext } from 'react-router'
import Status from '../../components/Status.jsx'
import PickEdition from './PickEdition.jsx'
import Subscribe from '../membership/Subscribe.jsx'

// One address: plans before subscribing, the editions to read afterwards.
export default function Newspaper() {
  const { user } = useOutletContext()
  if (user === undefined) return <Status />
  return user?.subscription ? <PickEdition /> : <Subscribe />
}
