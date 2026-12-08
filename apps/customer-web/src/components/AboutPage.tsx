import React from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  FileUp,
  Heart,
  MapPin,
  Receipt,
  ShieldCheck,
  Truck,
  UserRound,
} from './Icons';
import { PublicLayout, type PublicPageRoute } from './PublicLayout';
import AnimatedContent from './AnimatedContent';
import priorityBannerImg from '../assets/landing-priority-banner.webp';
import pharmacyStorefrontImg from '../assets/about-pharmacy-storefront.webp';
import pharmacistCareImg from '../assets/about-pharmacist-care.webp';

export interface AboutPageProps {
  isAuthenticated?: boolean;
  onNavigatePublic: (page: PublicPageRoute) => void;
  onOpenAuth: (mode: 'login' | 'register', targetNav?: any, hint?: string) => void;
}

const WHY_CHOOSE_ITEMS = [
  {
    title: 'Trusted Pharmacy Partners',
    desc: 'We connect customers with pharmacy partners to fulfil their medicine requirements.',
    Icon: Building2,
  },
  {
    title: 'Simple Prescription Upload',
    desc: 'Upload your prescription directly from your smartphone or computer without complicated procedures.',
    Icon: FileUp,
  },
  {
    title: 'Transparent Pricing',
    desc: 'Review your medicine estimate before confirming your order, helping you make informed decisions.',
    Icon: Receipt,
  },
  {
    title: 'Convenient Doorstep Delivery',
    desc: 'Receive your medicines at your preferred delivery address without unnecessary travel.',
    Icon: Truck,
  },
  {
    title: 'Real-Time Order Tracking',
    desc: 'Stay informed about your order from prescription review to doorstep delivery.',
    Icon: MapPin,
  },
  {
    title: 'Designed for Everyone',
    desc: 'A simple and accessible experience designed for individuals, families and senior citizens.',
    Icon: UserRound,
  },
];

const HEALTHCARE_AUDIENCE = [
  'Senior citizens',
  'Individuals requiring regular medication',
  'Busy professionals',
  'Families and caregivers',
];

export function AboutPage({
  isAuthenticated = false,
  onNavigatePublic,
  onOpenAuth,
}: AboutPageProps) {
  return (
    <PublicLayout
      activePage="about"
      isAuthenticated={isAuthenticated}
      onNavigatePublic={onNavigatePublic}
      onOpenAuth={onOpenAuth}
    >
      {/* Hero Section */}
      <section className="public-hero-band">
        <div className="public-container public-hero-grid">
          <AnimatedContent distance={18} duration={0.5} trigger="mount" className="public-hero-copy">
            <span className="public-eyebrow">ABOUT ZIVIPLUS</span>
            <h1 className="public-hero-title">Making Healthcare More Accessible.</h1>
            <p className="public-hero-desc">
              ZIVIPLUS connects you with trusted pharmacies, making it easier to order medicines and receive them at your doorstep. We bring convenience, transparency and care together through a simple digital platform.
            </p>
            <div className="public-hero-actions">
              <button
                type="button"
                className="public-btn-primary"
                onClick={() =>
                  onOpenAuth(
                    'login',
                    'dashboard',
                    'Sign in or create a ZIVIPLUS account to get started.'
                  )
                }
              >
                <span>Get Started</span>
                <ArrowRight size={17} />
              </button>
            </div>
          </AnimatedContent>

          <div className="public-hero-media">
            <img
              src={priorityBannerImg}
              alt="ZIVIPLUS courier delivering medicines safely to a senior citizen at home"
              className="public-hero-photo"
            />
          </div>
        </div>
      </section>

      {/* Who We Are */}
      <section className="public-section public-section--white">
        <div className="public-container public-split-grid">
          <div className="public-media-card">
            <img
              src={pharmacyStorefrontImg}
              alt="Licensed neighborhood pharmacy storefront connected with ZIVIPLUS"
              className="public-section-photo"
            />
          </div>

          <div className="public-split-copy">
            <h2 className="public-section-heading">Healthcare, Without the Hassle.</h2>
            <p className="public-body-text">
              ZIVIPLUS is a medicine delivery platform designed to simplify the way people access their everyday medicines. Instead of visiting multiple pharmacies or waiting in long queues, customers can upload their prescriptions, receive medicine estimates and arrange delivery directly from their homes.
            </p>
            <p className="public-body-text">
              Our platform connects customers, pharmacy partners and delivery partners through one convenient experience.
            </p>
          </div>
        </div>
      </section>

      {/* Our Mission & Our Vision */}
      <section className="public-section public-section--tint">
        <div className="public-container public-two-col-grid">
          <article className="public-feature-box">
            <div className="public-icon-badge" aria-hidden="true">
              <Heart size={22} />
            </div>
            <h2 className="public-card-heading">Our Mission</h2>
            <p className="public-body-text">
              To make essential medicines more accessible through a simple, reliable and user-friendly digital platform that supports individuals, families and senior citizens.
            </p>
          </article>

          <article className="public-feature-box">
            <div className="public-icon-badge" aria-hidden="true">
              <ShieldCheck size={22} />
            </div>
            <h2 className="public-card-heading">Our Vision</h2>
            <p className="public-body-text">
              To build a connected healthcare ecosystem where accessing medicines is convenient, transparent and dependable for everyone.
            </p>
          </article>
        </div>
      </section>

      {/* Why Choose ZIVIPLUS? */}
      <section className="public-section public-section--white">
        <div className="public-container">
          <div className="public-section-intro">
            <h2 className="public-section-heading">Why Choose ZIVIPLUS?</h2>
          </div>

          <div className="public-six-grid">
            {WHY_CHOOSE_ITEMS.map(({ title, desc, Icon }) => (
              <article key={title} className="public-grid-card">
                <div className="public-icon-badge" aria-hidden="true">
                  <Icon size={22} />
                </div>
                <h3 className="public-grid-card-title">{title}</h3>
                <p className="public-grid-card-desc">{desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Healthcare for Everyone */}
      <section className="public-section public-section--tint">
        <div className="public-container public-split-grid">
          <div className="public-split-copy">
            <span className="public-section-label">Healthcare for Everyone</span>
            <h2 className="public-section-heading">Designed Around Your Needs.</h2>
            <p className="public-body-text">
              Whether you require regular medication, are caring for your family or find it difficult to visit a pharmacy, ZIVIPLUS helps simplify the process of accessing medicines.
            </p>
            <ul className="public-check-list">
              {HEALTHCARE_AUDIENCE.map((audience) => (
                <li key={audience}>
                  <CheckCircle2 size={20} className="public-check-icon" aria-hidden="true" />
                  <span>{audience}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="public-media-card">
            <img
              src={pharmacistCareImg}
              alt="Licensed pharmacist checking a prescription and organizing medicines at a modern pharmacy counter"
              className="public-section-photo"
            />
          </div>
        </div>
      </section>

      {/* Our Commitment */}
      <section className="public-section public-section--white">
        <div className="public-container">
          <div className="public-commitment-banner">
            <div className="public-icon-badge is-large" aria-hidden="true">
              <ShieldCheck size={26} />
            </div>
            <div>
              <span className="public-section-label">Our Commitment</span>
              <h2 className="public-section-heading">Your Health. Our Priority.</h2>
              <p className="public-body-text">
                We are committed to providing a convenient medicine ordering experience through prescription verification, transparent estimates, responsible pharmacy fulfilment and clear communication throughout the delivery process.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA Section */}
      <section className="public-section public-section--cta">
        <div className="public-container public-cta-box">
          <h2 className="public-cta-title">Your Medicines, Closer Than Ever.</h2>
          <p className="public-cta-desc">Experience a simpler way to order your medicines.</p>
          <div className="public-cta-actions">
            <button
              type="button"
              className="public-btn-primary"
              onClick={() =>
                onOpenAuth(
                  'login',
                  'pharmacies',
                  'Sign in or create an account to order medicines from trusted pharmacies.'
                )
              }
            >
              <span>Order Medicines</span>
              <ArrowRight size={17} />
            </button>
            <button
              type="button"
              className="public-btn-outline"
              onClick={() => onNavigatePublic('how-it-works')}
            >
              <span>How It Works</span>
            </button>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

