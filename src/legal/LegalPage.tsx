import { useEffect } from 'react'
import './legal.css'

const contact = 'hello.rivse@gmail.com'
const titles = { privacy: 'Privacy Policy', terms: 'Terms of Service' }

export default function LegalPage({ page }: { page: keyof typeof titles }) {
  const title = titles[page]
  useEffect(() => {
    const previous = document.title
    document.title = `${title} | Blokvale`
    return () => { document.title = previous }
  }, [title])

  return (
    <div className="legal-page">
      <header className="legal-header"><a href="/">← Back to Blokvale</a></header>
      <main className="legal-document">
        <h1>{title}</h1>
        <p className="legal-date">Last updated <time dateTime="2026-12-31">31 December 2026</time></p>
        {page === 'privacy' ? <Privacy /> : <Terms />}
      </main>
      <footer className="legal-footer">
        {page === 'privacy' ? <a href="/terms">Terms of Service</a> : <a href="/privacy">Privacy Policy</a>}
      </footer>
    </div>
  )
}

function Privacy() {
  return (
    <>
      <p>This policy explains how Blokvale handles information when you play, sign in, build projects or share them with others.</p>

      <section>
        <h2>Information we collect and why</h2>
        <ul>
          <li><strong>Google sign-in.</strong> When you choose to sign in, Google shares your account identifier, email address and basic profile information, such as your name and profile picture, through Supabase Auth. We use this information to create and identify your account, keep you signed in and connect your saved work and lesson progress to your account.</li>
          <li><strong>Projects and progress.</strong> We store information you save to your account, such as lesson stars, project titles, maps, code blocks and other project content. We use it to deliver your lessons and let you reopen your cloud saves.</li>
          <li><strong>Playtest activity.</strong> We record events such as opening, running or solving a lesson or puzzle, completing island activities and the number of blocks used in some puzzles. These records can include a session identifier, the time of the event, a game item identifier and a guest or account identifier. We may also save the explorer name you enter. We use this information to see where players get stuck and improve the game. Some of this activity is recorded when you play as a guest.</li>
          <li><strong>Technical and support information.</strong> Our hosting and authentication providers may process network information such as IP addresses and request logs to deliver and protect the service. When you email us, we use your address and what you send to respond and handle your request.</li>
        </ul>
      </section>

      <section>
        <h2>Browser storage</h2>
        <p>Your browser stores settings, local projects, guest progress, sign-in state and a playtest session identifier. Blokvale may create a guest identifier when you play without a Google account. When Island Jam is available, a cookie identifies your browser so the service can remember your submission and enforce the voting limit. Clearing site data may sign you out and remove drafts or progress saved only in that browser.</p>
      </section>

      <section>
        <h2>Who can see your information</h2>
        <p>Cloud drafts are private to your account. Anyone with a project or Friend Challenge link can open the shared copy. If you send a challenge solve, its creator can see the name you enter and replay your solution. If you submit a project to Island Jam, its title and playable copy may be visible to other visitors. Avoid putting contact details or other personal information in names, maps, or messages you share.</p>
        <p>We use Cloudflare to deliver the site, Supabase for authentication and hosted data, and Google for Google sign-in. These providers handle information needed to deliver their services. Information may also be disclosed when legally required. Blokvale’s use of information received from Google APIs follows the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including its Limited Use requirements.</p>
      </section>

      <section>
        <h2>Retention and your choices</h2>
        <p>How long we keep information depends on why we need it. Account and save data support continued access to your account and work. Playtest activity helps us evaluate the game. We may also retain information needed to resolve a dispute, keep the service secure or meet a legal obligation. Browser-only information stays on your device until it expires or you clear it.</p>
        <p>To request access, correction or deletion of your information, or to ask us to remove a shared project or challenge, email <a href={`mailto:${contact}`}>{contact}</a>. We may ask for information to verify your request. Depending on where you live, you may also have rights to object to or restrict processing, request a portable copy or complain to your local privacy authority.</p>
      </section>

      <section>
        <h2>Young players</h2>
        <p>Use a nickname for your explorer and keep personal information out of anything you share. Parents and guardians can use the email above to ask what information Blokvale holds about their child or request deletion.</p>
      </section>
    </>
  )
}

function Terms() {
  return (
    <>
      <p>These terms apply when you use Blokvale, a game for learning to code, building 3D worlds and sharing coding challenges.</p>

      <section>
        <h2>Using Blokvale</h2>
        <p>You can play some parts as a guest. An account is required for features such as cloud saves and later lessons. Keep access to your Google account secure. If you need a parent or guardian’s permission to use an online service where you live, ask them before creating an account or sharing content.</p>
      </section>

      <section>
        <h2>Your creations</h2>
        <p>You keep any rights you have in the maps, programs and other content you create. When you save something to Blokvale, you give us permission to store and display it as needed to provide the service. When you share it, that permission also lets us make the shared copy available to people who can access the link or the feature where you published it.</p>
        <p>Share only material you have the right to use. Anyone with a project or challenge link can open the shared copy and may forward the link. Blokvale’s game, lessons and artwork belong to Blokvale or their respective rights holders.</p>
      </section>

      <section>
        <h2>Playing and sharing fairly</h2>
        <p>Respect other players. Do not share unlawful content, harass or impersonate anyone, or publish another person’s private information. Do not try to access someone else’s account or private drafts, disrupt the game, or manipulate votes. We may remove content or restrict access to address abuse, protect players or meet legal obligations.</p>
      </section>

      <section>
        <h2>Saves and availability</h2>
        <p>Features can change or become temporarily unavailable. Browser-only drafts and progress can be lost when you clear site data, switch browsers or change devices. Features that store a cloud save do so when you choose to save to your account. Any rights you have under applicable law still apply.</p>
      </section>

      <section>
        <h2>Questions and reports</h2>
        <p>Email <a href={`mailto:${contact}`}>{contact}</a> with questions or to report a project or challenge. Read our <a href="/privacy">Privacy Policy</a> to learn how Blokvale handles your information.</p>
      </section>
    </>
  )
}
