// The website the release tool is about to publish: North Coffee's shop, as its visitors will see it.
// A picture of a site, not a working one, with its own fixed colours like any real shop.
import { products } from './shop'

const cover = 'https://images.unsplash.com/photo-1657601825389-8073988c2728?w=1200&h=600&fit=crop&q=75&auto=format'
const wanted = ['House blend', 'Kenya, light roast', 'Enamel mug', 'Dripper']

export function ShopPreview() {
  return (
    <div role="img" aria-label="Preview of the North Coffee shop with its new cover for the Lisbon collection" className="@container overflow-hidden rounded-xl border shadow-card select-none">
      <div aria-hidden="true">
        <div className="flex items-center gap-3 border-b bg-panel px-3 py-2">
          <span className="flex gap-1.5">
            {[0, 1, 2].map((dot) => <span key={dot} className="size-2.5 rounded-full bg-input" />)}
          </span>
          <span className="mx-auto min-w-0 truncate rounded-md bg-card px-6 py-0.5 text-xs text-muted-foreground">release-24.preview.northcoffee.shop</span>
          <span className="w-10 @max-md:hidden" />
        </div>
        <div className="bg-[#faf6ef] text-[#2a1d15]">
          <div className="flex items-center gap-4 px-4 py-3 text-xs">
            <span className="font-serif text-base font-semibold">North Coffee</span>
            <span className="ml-auto flex gap-4 @max-md:hidden"><span>Coffee</span><span>Brewing</span><span>Cups</span></span>
            <span className="rounded-full bg-[#2a1d15] px-2.5 py-1 font-medium text-[#faf6ef] @max-md:ml-auto">Cart · 2</span>
          </div>
          <div className="relative">
            <img src={cover} alt="" loading="lazy" className="aspect-[2/1] w-full object-cover" />
            <div className="absolute inset-0 flex flex-col items-start justify-end bg-linear-to-t from-black/70 to-transparent p-4 text-white @md:p-6">
              <p className="text-[10px] font-medium tracking-[0.18em] uppercase">New this season</p>
              <p className="mt-1 font-serif text-2xl leading-tight @md:text-3xl">The Lisbon collection</p>
              <span className="mt-3 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-[#2a1d15]">Shop now</span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 p-4 @md:grid-cols-4">
            {wanted.map((name) => {
              const product = products.find((item) => item.name === name)!
              return (
                <div key={name}>
                  <img src={product.photo.replace('w=96&h=96', 'w=300&h=300')} alt="" loading="lazy" className="aspect-square w-full rounded-lg object-cover" />
                  <p className="mt-2 truncate text-xs font-medium">{name}</p>
                  <p className="text-xs text-[#2a1d15]/70">€{product.price}</p>
                </div>
              )
            })}
          </div>
          <p className="border-t border-black/10 py-2.5 text-center text-[11px] text-[#2a1d15]/70">Free shipping over €30 · Roasted in Porto</p>
        </div>
      </div>
    </div>
  )
}
