import Image from "next/image"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Calendar, Clock, User, ArrowLeft, Share2 } from "lucide-react"
import { Separator } from "@/components/ui/separator"
import NewsletterSignup from "@/components/newsletter-signup"
import { postsBySlug } from "@/lib/journalPosts"



const fallback = {
  title: "The Ekondo Journal",
  author: "Ekondo",
  authorBio: "Community stories and plant wisdom.",
  authorImage: "/placeholder-user.jpg",
  date: "",
  readTime: "",
  category: "Plant Care",
  image: "/images/fine plant image.webp",
  content: `<p>Article coming soon.</p>`,
}

export default function BlogPostPage({ params }: { params: { slug: string } }) {
  const post = postsBySlug[params.slug] ?? fallback

  return (
    <div className="flex flex-col bg-background">
      {/* Back Button */}
      <div className="container px-4 py-8">
        <Button variant="ghost" asChild>
          <Link href="/journal">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Journal
          </Link>
        </Button>
      </div>

      {/* Hero Section */}
      <div className="relative h-[55vh] min-h-[320px] sm:min-h-[400px] w-full overflow-hidden rounded-none">
        <Image src={post.image || "/placeholder.svg"} alt={post.title} fill className="object-cover" priority />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/50 to-transparent"></div>
      </div>

      {/* Article Content */}
      <article className="py-16 bg-background/80">
        <div className="container px-6">
          <Card className="border-none shadow-lg rounded-2xl max-w-4xl mx-auto bg-card">
            <CardContent className="p-6 md:p-10">
              {/* Category */}
            <div className="flex justify-center mb-6">
                <div className="bg-primary/10 text-primary text-xs font-semibold px-4 py-1 rounded-full">
                {post.category}
              </div>
            </div>

            {/* Title */}
              <h1 className="font-serif text-4xl md:text-5xl font-bold text-center mb-4 leading-tight">
                {post.title}
              </h1>

              {/* Meta */}
              <div className="flex flex-wrap items-center justify-center gap-4 text-xs md:text-sm text-muted-foreground mb-8">
                <div className="flex items-center gap-2"><Calendar className="h-4 w-4" />{post.date}</div>
              <span>•</span>
                <div className="flex items-center gap-2"><Clock className="h-4 w-4" />{post.readTime}</div>
              <span>•</span>
                <div className="flex items-center gap-2"><User className="h-4 w-4" />{post.author}</div>
            </div>

              <Separator className="mb-10" />

              {/* Ensure all images inside article content have a consistent rounded appearance */}
              <style>{`
                .article-content img,
                .article-content figure img {
                  border-radius: 0.75rem !important;
                  overflow: hidden;
                  object-fit: cover;
                  width: 100%;
                  max-width: 640px; 
                  height: 630px;
                  display: block;
                  margin: 0.75rem auto; /* center images */
                }
                .article-content figure {
                  overflow: hidden;
                  border-radius: 0.75rem;
                  margin: 1.25rem 0;
                }
              `}</style>

              {/* Main Text */}
              <div
                className="article-content prose prose-lg md:prose-xl max-w-none
                prose-headings:font-serif prose-headings:tracking-tight prose-headings:text-foreground
                prose-h2:text-3xl md:prose-h2:text-4xl prose-h2:font-extrabold prose-h2:border-b prose-h2:border-primary/30 prose-h2:pb-3
                prose-h3:text-2xl md:prose-h3:text-3xl prose-h3:font-bold
                prose-headings:mt-12 prose-headings:mb-6
                prose-p:mb-6 prose-p:leading-8 prose-p:text-foreground/90
                prose-ul:list-disc prose-ul:pl-6 prose-li:mb-2
                prose-strong:text-foreground
                prose-a:text-primary hover:prose-a:underline
                prose-blockquote:border-l-4 prose-blockquote:border-primary/40 prose-blockquote:pl-4 prose-blockquote:italic
                prose-img:rounded-xl"
                dangerouslySetInnerHTML={{ __html: post.content }}
              />

              <Separator className="my-12" />

              {/* Author Box */}
              <div className="flex flex-col sm:flex-row items-center gap-4">
                <div className="relative w-16 h-16 rounded-full overflow-hidden">
                  <Image src={post.authorImage || "/placeholder.svg"} alt={post.author} fill className="object-cover" />
                  </div>
                <div className="text-center sm:text-left">
                  <h3 className="font-serif text-xl font-semibold">{post.author}</h3>
                  <p className="text-muted-foreground text-sm">{post.authorBio}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
        </div>
        {/* Recommendations */}
        <div className="mt-16">
          <h2 className="text-2xl font-bold mb-6 text-center font-serif">Recommended Articles</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            {Object.entries(postsBySlug)
              .filter(([slug]) => slug !== params.slug)
              .slice(0, 2)
              .map(([slug, rec]) => (
                <Card key={slug} className="border-none shadow-md overflow-hidden group">
                  <Link href={`/journal/${slug}`}>
                    <div className="relative h-56 w-full overflow-hidden">
                      <Image src={rec.image || "/placeholder.svg"} alt={rec.title} fill className="object-cover group-hover:scale-105 transition-transform duration-300" />
                    </div>
                    <CardContent className="p-6 flex flex-col justify-center items-center">
                      <h3 className="font-serif text-lg font-bold mb-2 group-hover:text-primary transition-colors text-center">{rec.title}</h3>
                      <p className="text-muted-foreground text-sm mb-2 line-clamp-2">{rec.excerpt}</p>
                      <span className="text-xs text-muted-foreground">{rec.author}</span>
                    </CardContent>
                  </Link>
                </Card>
              ))}
          </div>
        </div>
      </article>

      {/* Stay Updated CTA */}
      <section className="py-16 md:py-24 bg-primary/5">
        <div className="container px-4">
          <div className="max-w-2xl mx-auto text-center">
            <h2 className="font-serif text-3xl md:text-4xl font-bold mb-4">Stay Updated</h2>
            <p className="text-muted-foreground mb-8">
              Get the latest articles, tips, and inspiration delivered to your inbox
            </p>
            <NewsletterSignup />
          </div>
        </div>
      </section>
    </div>
  )
}

