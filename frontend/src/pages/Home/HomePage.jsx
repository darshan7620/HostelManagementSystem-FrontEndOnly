import { useState } from 'react';
import { Link } from 'react-router-dom';
import './HomePage.css';

const photos = [
  {
    src: '/images/gallery/room.jpg',
    alt: 'Modern hostel room interior',
    caption: 'Comfortable Rooms',
  },
  {
    src: '/images/gallery/building.jpg',
    alt: 'College hostel building exterior',
    caption: 'Safe Campus Living',
  },
  {
    src: '/images/gallery/students.jpg',
    alt: 'Students collaborating on campus',
    caption: 'Student Community',
  },
  {
    src: '/images/gallery/mess.jpg',
    alt: 'Dining hall and mess area',
    caption: 'Mess & Dining',
  },
];

const features = [
  { icon: '👨‍🎓', title: 'Student Records', desc: 'Manage enrollments and profiles in one place.' },
  { icon: '🛏️', title: 'Room Allocation', desc: 'Assign rooms and track availability instantly.' },
  { icon: '🍽️', title: 'Mess Billing', desc: 'Attendance-based monthly bill calculation.' },
  { icon: '💳', title: 'Fee & Payments', desc: 'Track dues, payments, and receipts.' },
];

function GalleryImage({ src, alt, caption }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="gallery-fallback" role="img" aria-label={alt}>
        <span className="gallery-fallback-icon">🏠</span>
        <span>{caption}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

export default function HomePage() {
  return (
    <div className="home-page">
      <div className="home-bg-shapes" aria-hidden="true">
        <span className="shape shape-1" />
        <span className="shape shape-2" />
        <span className="shape shape-3" />
      </div>

      <header className="home-nav animate-fade-down">
        <div className="home-nav-brand">
          <span className="brand-icon">🏠</span>
          <span>HostelMS</span>
        </div>
        <nav className="home-nav-links">
          <a href="#gallery">Gallery</a>
          <a href="#features">Features</a>
          <Link to="/login" className="home-btn home-btn-primary">
            Receptionist Login
          </Link>
          <Link to="/signup" className="home-btn home-btn-outline">
            Sign up
          </Link>
        </nav>
      </header>

      <section className="home-hero">
        <div className="hero-content animate-fade-up">
          <p className="hero-badge">Smart Hostel Management</p>
          <h1>
            Welcome to Your
            <span className="hero-gradient"> Digital Hostel</span>
          </h1>
          <p className="hero-subtitle">
            Automate room allocation, mess billing, fee tracking, and reports —
            all in one modern platform built for colleges and universities.
          </p>
          <div className="hero-actions">
            <Link to="/login" className="home-btn home-btn-primary home-btn-lg">
              Receptionist Login
            </Link>
            <a href="#gallery" className="home-btn home-btn-outline home-btn-lg">
              View Gallery
            </a>
          </div>
          <div className="hero-stats">
            <div className="hero-stat animate-stat" style={{ animationDelay: '0.2s' }}>
              <strong>5</strong>
              <span>Modules</span>
            </div>
            <div className="hero-stat animate-stat" style={{ animationDelay: '0.4s' }}>
              <strong>24/7</strong>
              <span>Data Access</span>
            </div>
            <div className="hero-stat animate-stat" style={{ animationDelay: '0.6s' }}>
              <strong>100%</strong>
              <span>Automated Bills</span>
            </div>
          </div>
        </div>

        <div className="hero-visual animate-fade-up-delay">
          <div className="hero-image-main">
            <img
              src="/images/gallery/hero.jpg"
              alt="Students studying in a bright common room"
            />
            <div className="hero-image-float card-float">
              <img
                src="/images/gallery/hero-float.jpg"
                alt="University campus"
              />
            </div>
          </div>
        </div>
      </section>

      <section id="gallery" className="home-gallery">
        <div className="section-header animate-fade-up">
          <h2>Life at the Hostel</h2>
          <p>A glimpse of rooms, campus, community, and dining facilities.</p>
        </div>
        <div className="gallery-grid">
          {photos.map((photo, index) => (
            <figure
              key={photo.caption}
              className="gallery-card animate-gallery"
              style={{ animationDelay: `${index * 0.12}s` }}
            >
              <div className="gallery-img-wrap">
                <GalleryImage src={photo.src} alt={photo.alt} caption={photo.caption} />
                <div className="gallery-overlay">
                  <span>{photo.caption}</span>
                </div>
              </div>
            </figure>
          ))}
        </div>
      </section>

      <section id="features" className="home-features">
        <div className="section-header animate-fade-up">
          <h2>Everything You Need</h2>
          <p>Five integrated modules for complete hostel administration.</p>
        </div>
        <div className="features-grid">
          {features.map((f, index) => (
            <article
              key={f.title}
              className="feature-card animate-feature"
              style={{ animationDelay: `${index * 0.1}s` }}
            >
              <span className="feature-icon">{f.icon}</span>
              <h3>{f.title}</h3>
              <p>{f.desc}</p>
            </article>
          ))}
        </div>
        <div className="features-cta animate-fade-up">
          <Link to="/login" className="home-btn home-btn-primary home-btn-lg">
            Login to Dashboard →
          </Link>
        </div>
      </section>

      <footer className="home-footer">
        <p>Hostel Management System · React + FastAPI + MySQL</p>
        <p className="footer-sub">Built for academic projects and campus administration</p>
      </footer>
    </div>
  );
}
