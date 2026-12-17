import Image from "next/image"
import Link from "next/link"
import { ArrowRight, Droplets, Leaf, Sun } from "lucide-react"

const guides = [
  { name: "Aglaonema", image: "Aglaonema.png", care: "Easy", light: "Low to bright indirect light", water: "Water when the top few centimetres of soil feel dry." },
  { name: "Aloe Plant", image: "Aloe Plant.png", care: "Easy", light: "Bright light, with some gentle direct sun", water: "Let the soil dry out fully between waterings." },
  { name: "Cactus", image: "Cactus.png", care: "Easy", light: "Bright light", water: "Water sparingly and allow the soil to dry completely." },
  { name: "Calathea", image: "Calathea.png", care: "Attentive", light: "Medium, indirect light", water: "Keep lightly moist; avoid leaving the pot in standing water." },
  { name: "Coleus", image: "Coleus.png", care: "Easy", light: "Bright, indirect light", water: "Water when the surface begins to dry." },
  { name: "Cordyline", image: "Cordyline.png", care: "Moderate", light: "Bright, indirect light", water: "Water once the top layer of soil feels dry." },
  { name: "Dumbcane", image: "Dumbcane.png", care: "Moderate", light: "Medium to bright indirect light", water: "Keep soil lightly moist, not soggy." },
  { name: "Fern", image: "Fern.png", care: "Attentive", light: "Medium, indirect light", water: "Keep soil evenly moist and provide some humidity." },
  { name: "Golden Palm", image: "Golden palm.png", care: "Moderate", light: "Bright, indirect light", water: "Water when the top layer dries; empty excess water from the saucer." },
  { name: "Monstera", image: "Monstera.png", care: "Easy", light: "Bright, indirect light", water: "Water when the top few centimetres of soil are dry." },
  { name: "Peace Lily", image: "Peace Lily.png", care: "Moderate", light: "Low to medium, indirect light", water: "Water when the soil surface starts to dry." },
  { name: "Philodendron", image: "Philodendron.png", care: "Easy", light: "Medium to bright indirect light", water: "Let the top layer of soil dry between waterings." },
  { name: "Pothos", image: "Pothos.png", care: "Easy", light: "Low to bright indirect light", water: "Water when the soil is partly dry." },
  { name: "Purple Queen", image: "Purple Queen.png", care: "Easy", light: "Bright light", water: "Water when the surface feels dry; avoid waterlogged soil." },
  { name: "Rubber Plant", image: "Rubber Plant.png", care: "Easy", light: "Bright, indirect light", water: "Water when the top few centimetres of soil are dry." },
  { name: "Sansevieria", image: "Sansevieria.png", care: "Easy", light: "Low to bright indirect light", water: "Let soil dry fully before watering again." },
  { name: "Spider Plant", image: "Spider Plant.png", care: "Easy", light: "Bright, indirect light", water: "Water when the top layer of soil dries." },
  { name: "Spiral Ginger", image: "Spiral Ginger.png", care: "Attentive", light: "Bright, filtered light", water: "Keep soil evenly moist during active growth." },
  { name: "Succulent", image: "Succulent.png", care: "Easy", light: "Bright light", water: "Water deeply, then allow the soil to dry completely." },
  { name: "Umbrella Tree", image: "Umbrella Tree.png", care: "Moderate", light: "Bright, indirect light", water: "Water when the top layer of soil feels dry." },
]

const imagePath = (file: string) => `/images/Plant%20care/${encodeURIComponent(file)}`

export default function PlantCarePage() {
  return (
    <main className="mx-auto w-full max-w-[1400px] px-4 py-10 sm:px-6 md:py-14 lg:px-10">
      <section className="relative overflow-hidden rounded-[2rem] bg-primary/10 px-6 py-12 md:px-14 md:py-16">
        <div className="relative z-10 max-w-2xl">
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.18em] text-primary">Ekondo plant care</p>
          <h1 className="font-serif text-4xl font-bold tracking-tight md:text-6xl">A little care goes a long way.</h1>
          <p className="mt-5 max-w-xl text-muted-foreground md:text-lg">Find simple, plant-specific tips for light and watering, then build a routine that suits your home.</p>
          <a href="#guides" className="btn-gradient-clean mt-7 inline-flex items-center gap-2 rounded-full px-6 py-3 font-semibold text-white">Explore care guides <ArrowRight className="h-4 w-4" /></a>
        </div>
        <Leaf aria-hidden="true" className="absolute -bottom-10 -right-8 h-64 w-64 rotate-[-25deg] text-primary/10 md:h-96 md:w-96" />
      </section>

      <section className="py-10 md:py-14">
        <div className="mb-8 max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">Know your plant</p>
          <h2 id="guides" className="mt-2 font-serif text-3xl font-bold md:text-4xl">Care guides for every kind of green</h2>
          <p className="mt-3 text-muted-foreground">Care needs change with the season, your space and the plant itself. Use these tips as a starting point and check the soil before watering.</p>
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {guides.map((guide) => (
            <article key={guide.name} className="group overflow-hidden rounded-2xl border bg-card shadow-sm transition-shadow hover:shadow-lg">
              <div className="relative aspect-[4/3] overflow-hidden bg-muted">
                <Image src={imagePath(guide.image)} alt={`${guide.name} plant`} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw" className="object-cover transition-transform duration-500 group-hover:scale-105" />
                <span className="absolute left-3 top-3 rounded-full bg-background/90 px-3 py-1 text-xs font-semibold">{guide.care} care</span>
              </div>
              <div className="p-5">
                <h3 className="font-serif text-xl font-bold">{guide.name}</h3>
                <div className="mt-4 space-y-3 text-sm text-muted-foreground">
                  <p className="flex gap-2"><Sun className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span><strong className="text-foreground">Light:</strong> {guide.light}</span></p>
                  <p className="flex gap-2"><Droplets className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span><strong className="text-foreground">Water:</strong> {guide.water}</span></p>
                </div>
              </div>
            </article>
          ))}
        </div>
        <div className="mt-10 rounded-2xl bg-muted/60 p-6 text-center md:p-8">
          <h2 className="font-serif text-2xl font-bold">Looking for your next plant?</h2>
          <p className="mx-auto mt-2 max-w-xl text-muted-foreground">Browse the collection and choose a plant that fits the light and care routine you can offer.</p>
          <Link href="/retail" className="btn-gradient-clean mt-5 inline-flex items-center gap-2 rounded-full px-6 py-3 font-semibold text-white">Shop plants <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </section>
    </main>
  )
}
