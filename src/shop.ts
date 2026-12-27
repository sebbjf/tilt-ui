// The pretend shop behind the dashboard. Every number on it is counted from these orders, so they all agree.
export const DAY = 86_400_000
export const TODAY = '2027-03-10'
const DAYS = 200
const today = Date.parse(TODAY)
export const iso = (time: number) => new Date(time).toISOString().slice(0, 10)
export const daysAgo = (days: number) => iso(today - days * DAY)

export const statuses = ['New', 'Packed', 'Sent', 'Refunded'] as const
export type Status = (typeof statuses)[number]
export const channels = ['Search', 'Social', 'Newsletter']
export const people = [
  'Marta Ferreira', 'Jonas Weber', 'Inês Carvalho', 'Luca Bianchi', 'Sofie Jansen', 'Pablo Ortega',
  'Amélie Laurent', 'Tiago Sousa', 'Freya Lindqvist', 'Marek Nowak', 'Carmen Vidal', 'Oskar Berg',
  'Giulia Romano', 'Rui Almeida', 'Elena Petrova', 'Niklas Braun', 'Beatriz Lopes', 'Hugo Martin',
  'Lotte de Vries', 'Diego Navarro', 'Ana Kovač', 'Mateus Ribeiro', 'Clara Fontaine', 'Emil Larsen',
  'Noor Haddad', 'Sara Conti', 'Duarte Pinto', 'Lena Hoffmann', 'Iker Mendizábal', 'Zofia Wójcik',
]
const cities = ['Porto', 'Lisbon', 'Braga', 'Madrid', 'Berlin', 'Lyon', 'Milan', 'Amsterdam', 'Copenhagen']
const payments = ['Visa', 'Mastercard', 'PayPal', 'Apple Pay', 'MB Way']
// Stock photos, served by Unsplash under its free licence.
const stock = (id: string) => `https://images.unsplash.com/photo-${id}?w=96&h=96&fit=crop&q=75&auto=format`
export const products = [
  { name: 'House blend', price: 11, kind: 'Coffee', photo: stock('1712402832925-d41c446883d3') },
  { name: 'Kenya, light roast', price: 14, kind: 'Coffee', photo: stock('1562051036-e0eea191d42f') },
  { name: 'Decaf', price: 12, kind: 'Coffee', photo: stock('1780660231448-7f0aa4d236e9') },
  { name: 'Paper filters', price: 6, kind: 'Extras', photo: stock('1521677446241-d182a96ec49f') },
  { name: 'Enamel mug', price: 16, kind: 'Cups', photo: stock('1481973946307-512988dde8b1') },
  { name: 'Glass cup', price: 9, kind: 'Cups', photo: stock('1599070639100-282914a3a701') },
  { name: 'Dripper', price: 24, kind: 'Brewing', photo: stock('1534516484460-0b6099615d5a') },
  { name: 'Hand grinder', price: 58, kind: 'Brewing', photo: stock('1461988279488-1dac181a78f9') },
  { name: 'Gift card', price: 25, kind: 'Extras', photo: stock('1764385827352-78c20131fd47') },
]

export type Order = {
  id: string
  day: string
  /** When it came in, as "14:32". */
  time: string
  who: string
  city: string
  payment: string
  channel: string
  status: Status
  lines: { product: (typeof products)[number]; count: number }[]
  total: number
}

/** Made up, but the same every time. The newest is first. */
export function makeOrders(shop: string): Order[] {
  let seed = [...shop].reduce((sum, letter) => sum * 31 + letter.charCodeAt(0), 7) >>> 0
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2 ** 32
  }
  // The first ones are picked more often.
  const pick = <T,>(list: readonly T[]) => list[Math.floor(random() ** 1.6 * list.length)]!

  const any = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)]!
  const orders: Order[] = []
  for (let ago = DAYS - 1; ago >= 0; ago--) {
    const time = today - ago * DAY
    const weekend = new Date(time).getUTCDay() % 6 === 0
    const count = Math.round((9 + (1 - ago / DAYS) * 9) * (weekend ? 0.55 : 1) * (0.7 + random() * 0.6))
    // From 7 in the morning. Today it is not yet five.
    const times = Array.from({ length: count }, () => 420 + Math.floor(random() * (ago ? 960 : 580))).sort((a, b) => a - b)
    for (const minute of times) {
      const at = `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`
      const lines = Array.from({ length: 1 + Math.floor(random() * 2.4) }, () => ({ product: pick(products), count: random() < 0.25 ? 2 : 1 }))
        .filter((line, at, all) => all.findIndex((other) => other.product === line.product) === at)
      orders.push({
        id: `${1001 + orders.length}`,
        day: iso(time),
        time: at,
        who: any(people),
        city: pick(cities),
        payment: pick(payments),
        channel: pick(channels),
        status: random() < 0.03 ? 'Refunded' : ago === 0 ? (minute < 660 ? 'Packed' : 'New') : ago === 1 && minute > 1080 ? 'Packed' : 'Sent',
        lines,
        total: lines.reduce((sum, line) => sum + line.product.price * line.count, 0),
      })
    }
  }
  return orders.reverse()
}

export type Range = { from: string; to: string }

export const within = (orders: Order[], { from, to }: Range) => orders.filter((order) => order.day >= from && order.day <= to)

const dayName = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', timeZone: 'UTC' })
export const showDay = (day: string) => dayName.format(Date.parse(day))
export const showWhen = ({ day, time }: Order) => `${day === TODAY ? 'Today' : showDay(day)}, ${time}`

/** The range in steps, of a day or of a week if it is long. */
export function steps({ from, to }: Range) {
  const [start, end] = [Date.parse(from), Date.parse(to)]
  const size = (end - start) / DAY > 31 ? 7 : 1
  return Array.from({ length: Math.floor((end - start) / DAY / size) + 1 }, (_, i) => {
    const first = iso(start + i * size * DAY)
    const last = iso(Math.min(end, start + ((i + 1) * size - 1) * DAY))
    return { from: first, to: last, label: size === 1 ? showDay(first) : `${showDay(first)} – ${showDay(last)}` }
  })
}

/** The same number of days, just before. */
export const before = ({ from, to }: Range): Range => {
  const length = Date.parse(to) - Date.parse(from) + DAY
  return { from: iso(Date.parse(from) - length), to: iso(Date.parse(to) - length) }
}

export const sum = <T,>(list: T[], value: (item: T) => number) => list.reduce((all, item) => all + value(item), 0)
export const sales = (orders: Order[]) => sum(orders, (order) => (order.status === 'Refunded' ? 0 : order.total))
/** About one in thirty buys something. */
export const visits = (orders: Order[]) => sum(orders, (order) => Math.round(28 + 7 * Math.sin(Date.parse(order.day) / DAY / 12)))
export const euros = (value: number) => `€${Math.round(value).toLocaleString('en')}`
