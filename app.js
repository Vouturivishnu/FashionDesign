/*
  ==========================================================================
  FASHIONAI — MASTER APPLICATION CORE & STATE CONTROLLER
  Dark Luxury + Fashion + AI + Cyan/Teal Tech Engine
  ==========================================================================
*/

import { 
  initThreeEngine, 
  updateModel, 
  toggleExplodedView, 
  capture4KSnapshot, 
  buildMorphingAvatar, 
  setLightingPreset,
  applyPersonGarmentColor,
  selectCameraPreset,
  selectStudioLighting,
  toggle3DDisplayMode
} from './three-engine.js';

// ============================================================
// DEFAULT SEED DATA (10+ Designs, 8+ Tailors, 10+ Orders, Chat, Notifications)
// ============================================================
const DEFAULT_STATE = {
  activeRole: 'USER', // 'USER' | 'TAILOR' | 'ADMIN'
  activeRoute: 'view-step1-design',
  
  user: {
    id: 'usr_101',
    name: 'Vishnu Prasad',
    email: 'vishnu@fashionai.com',
    phone: '+91 98765 43210',
    avatar: 'V',
    preferences: 'Tech-Luxury, Satin & Silk',
    address: 'No. 12, Besant Nagar Main Road, Chennai - 600090'
  },

  measurements: {
    height: 172,
    shoulder: 44,
    chest: 96,
    waist: 82,
    hip: 98,
    sleeve: 62,
    neck: 38,
    arm: 68,
    inseam: 78,
    dressLength: 110
  },

  config: {
    type: 'Dress',
    style: 'Luxury',
    fabric: 'Satin',
    color: '#00F5FF',
    pattern: 'Plain',
    sleeves: 'Full',
    neck: 'Round',
    length: 'Medium',
    embellishment: 'None',
    estimatedPrice: 3499
  },

  activeDesign: {
    id: 'des_001',
    title: 'Midnight Silver Gown',
    category: 'Dress',
    style: 'Luxury',
    fabric: 'Satin',
    color: '#030408',
    colorName: 'Obsidian Black / Cyan Accent',
    pattern: 'Silver Embroidery',
    sleeves: 'Full',
    neck: 'Round',
    length: 'Long',
    embellishment: 'Embroidery',
    price: 3499,
    img: 'https://images.unsplash.com/photo-1566174053879-31528523f8ae?auto=format&fit=crop&w=800&q=80',
    description: 'A striking luxury evening gown with intricate silver-cyan embroidery, structured bodice, and fluid satin drape.'
  },

  selectedTailorId: 't_001',
  checkoutStep: 1,
  
  // High quality fashion designs database
  designs: [
    {
      id: 'des_001',
      title: 'Midnight Silver Gown',
      category: 'Dress',
      style: 'Luxury',
      fabric: 'Satin',
      color: '#030408',
      colorName: 'Obsidian Black',
      pattern: 'Silver Embroidery',
      price: 3499,
      img: 'https://images.unsplash.com/photo-1566174053879-31528523f8ae?auto=format&fit=crop&w=800&q=80',
      saved: true
    },
    {
      id: 'des_002',
      title: 'Royal Crimson Anarkali',
      category: 'Kurta',
      style: 'Wedding',
      fabric: 'Silk',
      color: '#DC2626',
      colorName: 'Crimson Red',
      pattern: 'Embroidered',
      price: 5899,
      img: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80',
      saved: true
    },
    {
      id: 'des_003',
      title: 'Pearl Dream Lehenga',
      category: 'Lehenga',
      style: 'Luxury',
      fabric: 'Chiffon',
      color: '#F8FAFC',
      colorName: 'Ivory Pearl',
      pattern: 'Floral',
      price: 7499,
      img: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=800&q=80',
      saved: true
    },
    {
      id: 'des_004',
      title: 'Urban Noir Tech Jacket',
      category: 'Jacket',
      style: 'Streetwear',
      fabric: 'Denim',
      color: '#0F172A',
      colorName: 'Charcoal Noir',
      pattern: 'Plain',
      price: 4299,
      img: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=800&q=80',
      saved: false
    },
    {
      id: 'des_005',
      title: 'Golden Heritage Sherwani',
      category: 'Suit',
      style: 'Traditional',
      fabric: 'Silk',
      color: '#D97706',
      colorName: 'Regal Gold',
      pattern: 'Embroidered',
      price: 8999,
      img: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=800&q=80',
      saved: true
    },
    {
      id: 'des_006',
      title: 'Ocean Luxe Tuxedo',
      category: 'Suit',
      style: 'Formal',
      fabric: 'Velvet',
      color: '#00A6BA',
      colorName: 'Teal Blue',
      pattern: 'Plain',
      price: 6499,
      img: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=800&q=80',
      saved: true
    },
    {
      id: 'des_007',
      title: 'Cyberpunk Holo-Kurta',
      category: 'Kurta',
      style: 'Minimal',
      fabric: 'Silk',
      color: '#00F5FF',
      colorName: 'Neon Cyan',
      pattern: 'Geometric',
      price: 3199,
      img: 'https://images.unsplash.com/photo-1597983073493-88cd35cf93b0?auto=format&fit=crop&w=800&q=80',
      saved: false
    },
    {
      id: 'des_008',
      title: 'Zenith Emerald Saree',
      category: 'Saree',
      style: 'Traditional',
      fabric: 'Silk',
      color: '#059669',
      colorName: 'Emerald Green',
      pattern: 'Embroidered',
      price: 6799,
      img: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=800&q=80',
      saved: true
    },
    {
      id: 'des_009',
      title: 'Solar Flare Blazer',
      category: 'Jacket',
      style: 'Casual',
      fabric: 'Linen',
      color: '#F59E0B',
      colorName: 'Amber Gold',
      pattern: 'Plain',
      price: 4899,
      img: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=800&q=80',
      saved: false
    },
    {
      id: 'des_010',
      title: 'Obsidian Drape Saree',
      category: 'Saree',
      style: 'Luxury',
      fabric: 'Satin',
      color: '#1E293B',
      colorName: 'Slate Obsidian',
      pattern: 'Floral',
      price: 4199,
      img: 'https://images.unsplash.com/photo-1610030469668-9655ecbb0f40?auto=format&fit=crop&w=800&q=80',
      saved: false
    },
    {
      id: 'des_011',
      title: 'Aero-Mesh Street Hoodie',
      category: 'T-Shirt',
      style: 'Streetwear',
      fabric: 'Cotton',
      color: '#0284C7',
      colorName: 'Electric Azure',
      pattern: 'Striped',
      price: 2899,
      img: 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=800&q=80',
      saved: false
    },
    {
      id: 'des_012',
      title: 'Celestial Indigo Blouse',
      category: 'Blouse',
      style: 'Wedding',
      fabric: 'Silk',
      color: '#1E1B4B',
      colorName: 'Deep Indigo',
      pattern: 'Embroidered',
      price: 1999,
      img: 'https://images.unsplash.com/photo-1596783049587-ffc29804b4c7?auto=format&fit=crop&w=800&q=80',
      saved: true
    }
  ],

  // Tailors Marketplace database
  tailors: [
    {
      id: 't_001',
      name: 'Ananya Couture',
      tagline: 'Haute Couture & Bridal Atelier',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
      cover: 'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=1000&q=80',
      rating: 4.9,
      reviewsCount: 128,
      experience: '8 Yrs',
      location: 'Besant Nagar, Chennai',
      distance: '0.8 km',
      specializations: ['Wedding Wear', 'Designer Dresses', 'Sarees'],
      specialtyText: 'Wedding Wear • Designer Dresses',
      startingPrice: 999,
      verified: true,
      available: true,
      earnings: 45820,
      portfolio: [
        'https://images.unsplash.com/photo-1566174053879-31528523f8ae?auto=format&fit=crop&w=600&q=80',
        'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=600&q=80',
        'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=600&q=80',
        'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=600&q=80',
        'https://images.unsplash.com/photo-1596783049587-ffc29804b4c7?auto=format&fit=crop&w=600&q=80',
        'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=600&q=80'
      ],
      services: [
        { name: 'Bridal Lehengas & Gowns', time: '5–7 Days', price: '₹2,499' },
        { name: 'Designer Evening Dresses', time: '3–4 Days', price: '₹1,999' },
        { name: 'Custom Blouse & Saree Fall', time: '2 Days', price: '₹999' },
        { name: 'Express Fitting & Alteration', time: '24 Hours', price: '₹499' }
      ],
      reviews: [
        { user: 'Deepa S.', rating: 5, comment: 'Flawless stitching for my reception gown. Exactly matched the AI prompt specifications!', date: '3 days ago' },
        { user: 'Sneha Patel', rating: 5, comment: 'Very professional. Communicated regularly in chat and delivery was on time.', date: '1 week ago' }
      ]
    },
    {
      id: 't_002',
      name: 'Royal Stitch Studio',
      tagline: 'Gentlemen Bespoke & Tuxedo Studio',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
      cover: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=1000&q=80',
      rating: 4.8,
      reviewsCount: 94,
      experience: '12 Yrs',
      location: 'Nungambakkam, Chennai',
      distance: '2.3 km',
      specializations: ['Formal Wear', 'Suits', 'Tuxedos'],
      specialtyText: 'Formal Wear • Suits & Tuxedos',
      startingPrice: 1499,
      verified: true,
      available: true,
      earnings: 38400,
      portfolio: [
        'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=600&q=80',
        'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=600&q=80',
        'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=600&q=80',
        'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=600&q=80',
        'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=600&q=80',
        'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=600&q=80'
      ],
      services: [
        { name: '3-Piece Bespoke Tuxedo', time: '6–8 Days', price: '₹3,499' },
        { name: 'Italian Fit Blazer', time: '4–5 Days', price: '₹1,999' },
        { name: 'Formal Trousers & Shirt', time: '3 Days', price: '₹1,499' }
      ],
      reviews: [
        { user: 'Arjun Rao', rating: 5, comment: 'Best bespoke suit tailor in Chennai. The shoulder pads and waistline contour are perfection.', date: '2 weeks ago' }
      ]
    },
    {
      id: 't_003',
      name: 'Trend Threads Boutique',
      tagline: 'Contemporary Ethnic & Fusion Stitches',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80',
      cover: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=1000&q=80',
      rating: 4.7,
      reviewsCount: 76,
      experience: '6 Yrs',
      location: 'T. Nagar, Chennai',
      distance: '1.4 km',
      specializations: ['Sarees', 'Blouses', 'Kurtas'],
      specialtyText: 'Sarees • Blouses & Kurtas',
      startingPrice: 799,
      verified: true,
      available: true,
      earnings: 29150,
      portfolio: [
        'https://images.unsplash.com/photo-1610030469668-9655ecbb0f40?auto=format&fit=crop&w=600&q=80',
        'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=600&q=80',
        'https://images.unsplash.com/photo-1596783049587-ffc29804b4c7?auto=format&fit=crop&w=600&q=80',
        'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=600&q=80'
      ],
      services: [
        { name: 'Designer Blouse with Tassels', time: '2 Days', price: '₹999' },
        { name: 'Anarkali Kurta Stitching', time: '3 Days', price: '₹1,299' },
        { name: 'Simple Saree Draping & Fall', time: '1 Day', price: '₹799' }
      ],
      reviews: [
        { user: 'Meera R.', rating: 5, comment: 'Loved the sleeve detailing and quick turnaround.', date: '3 weeks ago' }
      ]
    },
    {
      id: 't_004',
      name: 'Master Vikram Bespoke',
      tagline: 'Heritage Royal Sherwani Mastercraft',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
      cover: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=1000&q=80',
      rating: 4.9,
      reviewsCount: 156,
      experience: '15 Yrs',
      location: 'Alwarpet, Chennai',
      distance: '3.1 km',
      specializations: ['Traditional', 'Suits', 'Wedding Wear'],
      specialtyText: 'Traditional Sherwanis • Suits',
      startingPrice: 1899,
      verified: true,
      available: true,
      earnings: 62100,
      portfolio: [
        'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=600&q=80',
        'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=600&q=80',
        'https://images.unsplash.com/photo-1597983073493-88cd35cf93b0?auto=format&fit=crop&w=600&q=80'
      ],
      services: [
        { name: 'Royal Brocade Sherwani', time: '7 Days', price: '₹3,999' },
        { name: 'Kurta Pyjama with Waistcoat', time: '4 Days', price: '₹1,899' }
      ],
      reviews: [
        { user: 'Rahul Sharma', rating: 5, comment: 'Master Vikram crafted my wedding sherwani to perfection. 10/10.', date: '1 month ago' }
      ]
    },
    {
      id: 't_005',
      name: 'Priya Handlooms & Atelier',
      tagline: 'Handwoven Silks & Authentic Drape Specialists',
      avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80',
      cover: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=1000&q=80',
      rating: 4.8,
      reviewsCount: 88,
      experience: '9 Yrs',
      location: 'Mylapore, Chennai',
      distance: '2.7 km',
      specializations: ['Sarees', 'Wedding Wear', 'Blouses'],
      specialtyText: 'Handcrafted Sarees • Lehengas',
      startingPrice: 1199,
      verified: true,
      available: true,
      earnings: 34500,
      portfolio: [
        'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=600&q=80',
        'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=600&q=80'
      ],
      services: [
        { name: 'Bridal Kanjeevaram Blouse Zari', time: '3 Days', price: '₹1,499' },
        { name: 'Pleated Half-Saree Set', time: '4 Days', price: '₹1,899' }
      ],
      reviews: []
    },
    {
      id: 't_006',
      name: 'Zenith Cyber-Atelier',
      tagline: 'Next-Gen Streetwear & Techwear Specialists',
      avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=400&q=80',
      cover: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=1000&q=80',
      rating: 5.0,
      reviewsCount: 42,
      experience: '4 Yrs',
      location: 'OMR Tech Corridor, Chennai',
      distance: '4.5 km',
      specializations: ['Streetwear', 'Jackets', 'Casual'],
      specialtyText: 'Futuristic Techwear • Jackets',
      startingPrice: 1699,
      verified: true,
      available: true,
      earnings: 21800,
      portfolio: [
        'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=600&q=80',
        'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=600&q=80'
      ],
      services: [
        { name: 'Cyber Mesh Tech Jacket', time: '4 Days', price: '₹2,299' },
        { name: 'Reinforced Cargo Trousers', time: '3 Days', price: '₹1,699' }
      ],
      reviews: []
    },
    {
      id: 't_007',
      name: 'Kavitha Bridal Studio',
      tagline: 'Intricate Aari & Zardosi Hand Embroidery',
      avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=400&q=80',
      cover: 'https://images.unsplash.com/photo-1566174053879-31528523f8ae?auto=format&fit=crop&w=1000&q=80',
      rating: 4.6,
      reviewsCount: 64,
      experience: '7 Yrs',
      location: 'Anna Nagar, Chennai',
      distance: '5.2 km',
      specializations: ['Wedding Wear', 'Blouses'],
      specialtyText: 'Intricate Embroidery • Sarees',
      startingPrice: 899,
      verified: false,
      available: false,
      earnings: 18900,
      portfolio: [
        'https://images.unsplash.com/photo-1596783049587-ffc29804b4c7?auto=format&fit=crop&w=600&q=80'
      ],
      services: [
        { name: 'Heavy Zardosi Bridal Blouse', time: '5 Days', price: '₹1,799' }
      ],
      reviews: []
    },
    {
      id: 't_008',
      name: 'Elite Dapper Tailors',
      tagline: 'Premium Corporate & Formal Silhouettes',
      avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=400&q=80',
      cover: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=80',
      rating: 4.9,
      reviewsCount: 112,
      experience: '11 Yrs',
      location: 'Egmore, Chennai',
      distance: '3.8 km',
      specializations: ['Formal Wear', 'Suits', 'Shirts'],
      specialtyText: 'Luxury Formal Wear • Shirts & Pants',
      startingPrice: 1299,
      verified: true,
      available: true,
      earnings: 51200,
      portfolio: [
        'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=600&q=80'
      ],
      services: [
        { name: 'Custom Egyptian Cotton Shirt', time: '2 Days', price: '₹1,299' },
        { name: 'Pleated Linen Trousers', time: '2 Days', price: '₹1,499' }
      ],
      reviews: []
    }
  ],

  // Lifecycle orders database
  orders: [
    {
      id: 'FA-10284',
      customerName: 'Vishnu Prasad',
      customerPhone: '+91 98765 43210',
      customerEmail: 'vishnu@fashionai.com',
      tailorId: 't_001',
      tailorName: 'Ananya Couture',
      designName: 'Midnight Silver Gown',
      designImg: 'https://images.unsplash.com/photo-1566174053879-31528523f8ae?auto=format&fit=crop&w=800&q=80',
      amount: 4097,
      breakdown: { design: 2499, tailoring: 999, custom: 499, delivery: 100 },
      status: 'Cutting', // 'Placed', 'Accepted', 'Measurements Confirmed', 'Cutting', 'Stitching', 'Quality Check', 'Ready', 'Delivered', 'Cancelled'
      deliveryDate: '12 September 2026',
      orderDate: '24 Aug 2026',
      address: 'No. 12, Besant Nagar Main Road, Chennai - 600090',
      paymentMethod: 'UPI (GPay)',
      specs: {
        fabric: 'Satin',
        color: 'Obsidian Black / Cyan Accent',
        sleeves: 'Full Sleeves',
        neck: 'Round Neck',
        embellishment: 'Silver Embroidery',
        dimensions: 'Height: 172cm | Chest: 96cm | Waist: 82cm | Hip: 98cm'
      }
    },
    {
      id: 'FA-10283',
      customerName: 'Vishnu Prasad',
      customerPhone: '+91 98765 43210',
      customerEmail: 'vishnu@fashionai.com',
      tailorId: 't_002',
      tailorName: 'Royal Stitch Studio',
      designName: 'Ocean Luxe Tuxedo',
      designImg: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=800&q=80',
      amount: 7999,
      breakdown: { design: 4999, tailoring: 2400, custom: 500, delivery: 100 },
      status: 'Stitching',
      deliveryDate: '05 September 2026',
      orderDate: '20 Aug 2026',
      address: 'No. 12, Besant Nagar Main Road, Chennai - 600090',
      paymentMethod: 'Credit Card',
      specs: {
        fabric: 'Velvet',
        color: 'Teal Blue',
        sleeves: 'Full Sleeves',
        neck: 'Collar',
        embellishment: 'None',
        dimensions: 'Height: 172cm | Chest: 96cm | Waist: 82cm'
      }
    },
    {
      id: 'FA-10282',
      customerName: 'Vishnu Prasad',
      customerPhone: '+91 98765 43210',
      customerEmail: 'vishnu@fashionai.com',
      tailorId: 't_003',
      tailorName: 'Trend Threads Boutique',
      designName: 'Celestial Indigo Blouse',
      designImg: 'https://images.unsplash.com/photo-1596783049587-ffc29804b4c7?auto=format&fit=crop&w=800&q=80',
      amount: 2499,
      breakdown: { design: 1499, tailoring: 800, custom: 100, delivery: 100 },
      status: 'Delivered',
      deliveryDate: '18 August 2026',
      orderDate: '10 Aug 2026',
      address: 'No. 12, Besant Nagar Main Road, Chennai - 600090',
      paymentMethod: 'COD',
      specs: {
        fabric: 'Silk',
        color: 'Deep Indigo',
        sleeves: 'Short',
        neck: 'V-Neck',
        embellishment: 'Embroidered',
        dimensions: 'Chest: 96cm | Shoulder: 44cm'
      }
    },
    {
      id: 'FA-10281',
      customerName: 'Rahul Sharma',
      customerPhone: '+91 98111 22334',
      customerEmail: 'rahul.s@gmail.com',
      tailorId: 't_004',
      tailorName: 'Master Vikram Bespoke',
      designName: 'Golden Heritage Sherwani',
      designImg: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=800&q=80',
      amount: 9999,
      breakdown: { design: 6000, tailoring: 3499, custom: 400, delivery: 100 },
      status: 'Quality Check',
      deliveryDate: '28 August 2026',
      orderDate: '15 Aug 2026',
      address: 'Plot 44, Jubilee Hills, Hyderabad',
      paymentMethod: 'UPI',
      specs: {
        fabric: 'Silk Brocade',
        color: 'Regal Gold',
        sleeves: 'Full',
        neck: 'Collar',
        embellishment: 'Embroidered',
        dimensions: 'Height: 180cm | Chest: 102cm'
      }
    },
    {
      id: 'FA-10280',
      customerName: 'Priya Nair',
      customerPhone: '+91 97788 99001',
      customerEmail: 'priya.nair@outlook.com',
      tailorId: 't_001',
      tailorName: 'Ananya Couture',
      designName: 'Pearl Dream Lehenga',
      designImg: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=800&q=80',
      amount: 8499,
      breakdown: { design: 5500, tailoring: 2499, custom: 400, delivery: 100 },
      status: 'Accepted',
      deliveryDate: '15 September 2026',
      orderDate: '25 Aug 2026',
      address: 'Apt 4B, Skyview Towers, Bangalore',
      paymentMethod: 'Card',
      specs: {
        fabric: 'Chiffon',
        color: 'Ivory Pearl',
        sleeves: 'Sleeveless',
        neck: 'Boat',
        embellishment: 'Sequins',
        dimensions: 'Height: 165cm | Waist: 76cm'
      }
    },
    {
      id: 'FA-10279',
      customerName: 'Arjun Rao',
      customerPhone: '+91 96655 44332',
      customerEmail: 'arjun.rao@techcorp.io',
      tailorId: 't_006',
      tailorName: 'Zenith Cyber-Atelier',
      designName: 'Urban Noir Tech Jacket',
      designImg: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=800&q=80',
      amount: 5299,
      breakdown: { design: 3200, tailoring: 1699, custom: 300, delivery: 100 },
      status: 'Placed',
      deliveryDate: '20 September 2026',
      orderDate: '26 Aug 2026',
      address: 'Tower 9, Cyber City, Gurgaon',
      paymentMethod: 'UPI',
      specs: {
        fabric: 'Denim & Tech Latex',
        color: 'Charcoal Noir',
        sleeves: 'Full',
        neck: 'Collar',
        embellishment: 'None',
        dimensions: 'Chest: 100cm | Waist: 84cm'
      }
    },
    {
      id: 'FA-10278',
      customerName: 'Deepa S.',
      customerPhone: '+91 95544 33221',
      customerEmail: 'deepa.sundar@gmail.com',
      tailorId: 't_005',
      tailorName: 'Priya Handlooms & Atelier',
      designName: 'Zenith Emerald Saree',
      designImg: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=800&q=80',
      amount: 7199,
      breakdown: { design: 5200, tailoring: 1499, custom: 400, delivery: 100 },
      status: 'Ready',
      deliveryDate: '30 August 2026',
      orderDate: '18 Aug 2026',
      address: 'No. 8, Gandhi Road, Chennai',
      paymentMethod: 'UPI',
      specs: {
        fabric: 'Silk',
        color: 'Emerald Green',
        sleeves: 'Half',
        neck: 'Round',
        embellishment: 'Embroidered',
        dimensions: 'Height: 160cm | Waist: 78cm'
      }
    },
    {
      id: 'FA-10277',
      customerName: 'Sneha Patel',
      customerPhone: '+91 94433 22110',
      customerEmail: 'sneha.p@yahoo.com',
      tailorId: 't_008',
      tailorName: 'Elite Dapper Tailors',
      designName: 'Solar Flare Blazer',
      designImg: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=800&q=80',
      amount: 5499,
      breakdown: { design: 3600, tailoring: 1499, custom: 300, delivery: 100 },
      status: 'Delivered',
      deliveryDate: '10 August 2026',
      orderDate: '01 Aug 2026',
      address: '22 Park Lane, Mumbai',
      paymentMethod: 'Card',
      specs: {
        fabric: 'Linen',
        color: 'Amber Gold',
        sleeves: 'Full',
        neck: 'Collar',
        embellishment: 'None',
        dimensions: 'Chest: 92cm | Shoulder: 40cm'
      }
    },
    {
      id: 'FA-10276',
      customerName: 'Vikram K.',
      customerPhone: '+91 93322 11009',
      customerEmail: 'vikram.k@gmail.com',
      tailorId: 't_001',
      tailorName: 'Ananya Couture',
      designName: 'Cyberpunk Holo-Kurta',
      designImg: 'https://images.unsplash.com/photo-1597983073493-88cd35cf93b0?auto=format&fit=crop&w=800&q=80',
      amount: 3999,
      breakdown: { design: 2600, tailoring: 999, custom: 300, delivery: 100 },
      status: 'Stitching',
      deliveryDate: '08 September 2026',
      orderDate: '22 Aug 2026',
      address: 'Flat 12C, OMR Greens, Chennai',
      paymentMethod: 'UPI',
      specs: {
        fabric: 'Silk',
        color: 'Neon Cyan',
        sleeves: 'Full',
        neck: 'Round',
        embellishment: 'None',
        dimensions: 'Height: 175cm | Chest: 98cm'
      }
    },
    {
      id: 'FA-10275',
      customerName: 'Meera R.',
      customerPhone: '+91 92211 00998',
      customerEmail: 'meera.ramesh@gmail.com',
      tailorId: 't_002',
      tailorName: 'Royal Stitch Studio',
      designName: 'Royal Crimson Anarkali',
      designImg: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80',
      amount: 6899,
      breakdown: { design: 4500, tailoring: 1999, custom: 300, delivery: 100 },
      status: 'Delivered',
      deliveryDate: '02 August 2026',
      orderDate: '20 Jul 2026',
      address: '5th Cross, Malleshwaram, Bangalore',
      paymentMethod: 'UPI',
      specs: {
        fabric: 'Silk',
        color: 'Crimson Red',
        sleeves: 'Full',
        neck: 'Round',
        embellishment: 'Embroidered',
        dimensions: 'Height: 168cm | Chest: 94cm'
      }
    }
  ],

  // Chat messages database
  chatThreads: {
    't_001': [
      { sender: 'tailor', text: 'Hello Vishnu! Ananya Couture here. We have received your order #FA-10284 for the Midnight Silver Gown.', time: '10:30 AM', attachment: null },
      { sender: 'user', text: 'Can you make the sleeves slightly longer past the wrist and ensure the satin lining is breathable?', time: '10:32 AM', attachment: null },
      { sender: 'tailor', text: 'Yes, absolutely! We will add 3cm extra to the wrist cuff and use our premium breathable pure silk lining.', time: '10:35 AM', attachment: null },
      { sender: 'user', text: 'Sharing my latest saved biometric dimensions for reference.', time: '10:38 AM', attachment: { type: 'measurements', label: 'Biometrics: Chest 96cm | Waist 82cm | Sleeves 65cm' } }
    ],
    't_002': [
      { sender: 'tailor', text: 'Greetings Vishnu! Royal Stitch Studio is preparing fabric cuts for your Ocean Luxe Tuxedo.', time: 'Yesterday', attachment: null },
      { sender: 'user', text: 'Please ensure the lapel uses a matte satin trim rather than high-gloss.', time: 'Yesterday', attachment: null },
      { sender: 'tailor', text: 'Noted with thanks. We have updated your cutting card specifications.', time: 'Yesterday', attachment: null }
    ],
    't_003': [
      { sender: 'tailor', text: 'Your Celestial Indigo Blouse has been safely delivered! Hope the fitting is perfect.', time: '18 Aug', attachment: null },
      { sender: 'user', text: 'The fitting is fantastic! Thank you so much for the quick turnaround.', time: '18 Aug', attachment: null }
    ]
  },

  // Notifications database
  notifications: [
    { id: 'notif_1', category: 'Order Update', title: 'Order #FA-10284 is now in Cutting phase by Ananya Couture.', time: '20 mins ago', read: false },
    { id: 'notif_2', category: 'AI Generation', title: 'AI Studio: Your Midnight Silver custom render is ready for 3D customization.', time: '2 hours ago', read: false },
    { id: 'notif_3', category: 'Message', title: 'Ananya Couture sent you a message: "We have updated your cutting card..."', time: 'Yesterday', read: true },
    { id: 'notif_4', category: 'Order Completed', title: 'Order #FA-10282 was delivered successfully.', time: '18 Aug 2026', read: true },
    { id: 'notif_5', category: 'System', title: 'Welcome to FashionAI Studio Suite MVP V2.4.', time: '24 Aug 2026', read: true }
  ],

  // Admin users directory
  adminUsers: [
    { id: 'usr_101', name: 'Vishnu Prasad', email: 'vishnu@fashionai.com', phone: '+91 98765 43210', ordersCount: 3, status: 'Active' },
    { id: 'usr_102', name: 'Rahul Sharma', email: 'rahul.s@gmail.com', phone: '+91 98111 22334', ordersCount: 1, status: 'Active' },
    { id: 'usr_103', name: 'Priya Nair', email: 'priya.nair@outlook.com', phone: '+91 97788 99001', ordersCount: 1, status: 'Active' },
    { id: 'usr_104', name: 'Arjun Rao', email: 'arjun.rao@techcorp.io', phone: '+91 96655 44332', ordersCount: 1, status: 'Active' },
    { id: 'usr_105', name: 'Deepa S.', email: 'deepa.sundar@gmail.com', phone: '+91 95544 33221', ordersCount: 1, status: 'Active' },
    { id: 'usr_106', name: 'Sneha Patel', email: 'sneha.p@yahoo.com', phone: '+91 94433 22110', ordersCount: 1, status: 'Active' },
    { id: 'usr_107', name: 'Vikram K.', email: 'vikram.k@gmail.com', phone: '+91 93322 11009', ordersCount: 1, status: 'Active' },
    { id: 'usr_108', name: 'Meera R.', email: 'meera.ramesh@gmail.com', phone: '+91 92211 00998', ordersCount: 1, status: 'Active' },
    { id: 'usr_109', name: 'Karthik Raja', email: 'karthik.raja@live.com', phone: '+91 91100 88776', ordersCount: 0, status: 'Blocked' }
  ]
};

// Application State Proxy with LocalStorage Persistence
export let state = loadPersistedState();

function loadPersistedState() {
  try {
    const local = localStorage.getItem('FASHIONAI_STATE_V1');
    if (local) {
      const parsed = JSON.parse(local);
      const merged = { ...DEFAULT_STATE, ...parsed };
      if (merged.activeRoute === 'view-fashn-vton' || merged.activeRoute === 'view-step2-avatar') {
        merged.activeRoute = 'view-step1-design';
      }
      if (merged.config && (merged.config.type === 'Polo Shirt' || merged.config.fabric === 'Pique Knit')) {
        merged.config = { ...DEFAULT_STATE.config };
      }
      return merged;
    }
  } catch (e) {
    console.warn('Failed to load state from localStorage, using default seed.');
  }
  return JSON.parse(JSON.stringify(DEFAULT_STATE));
}

export function persistState() {
  try {
    localStorage.setItem('FASHIONAI_STATE_V1', JSON.stringify(state));
  } catch (e) {
    console.error('Failed to persist state:', e);
  }
}

// ============================================================
// SYSTEM BOOTSTRAP & EVENT ROUTING
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  initApp();
});

function initApp() {
  applyStudioTheme(state.theme || 'white-luxury');
  setupNavigationListeners();
  setupRoleSwitcher();
  setupAuthPanels();
  renderAllViews();
  setupCustomizerControls();
  setupColorPickers();
  
  // Attach all global window callbacks for HTML elements
  bindGlobalWindowFunctions();

  // Navigate to Step 1 directly so user enters the professional 4-step suite immediately
  if (!state.activeRoute || state.activeRoute === 'view-showcase') {
    state.activeRoute = 'view-step1-design';
  }
  navigateToRoute(state.activeRoute);
}

// ============================================================
// REFERENCE SHOWCASE INTERACTION FUNCTIONS (SECTIONS 3 & 4)
// ============================================================
const LOOKBOOK_PRESETS = {
  terracotta: {
    title: 'Terracotta Wool Jacket & Pants',
    sub: 'Italian Brushed Wool • Bespoke Fit',
    price: '₹3,499',
    img: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=700&q=80',
    swatch: 'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=200&q=80'
  },
  olive: {
    title: 'Olive Duster Trench Coat',
    sub: 'Water-Repellent Gabardine Silk Drape',
    price: '₹4,899',
    img: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=700&q=80',
    swatch: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80'
  },
  emerald: {
    title: 'Emerald Buttoned Haute Dress',
    sub: 'Organic Structured Silk-Linen Blend',
    price: '₹5,200',
    img: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=700&q=80',
    swatch: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=200&q=80'
  },
  scarf: {
    title: 'Amber Wool Cashmere Scarf Look',
    sub: 'Heritage Hand-Woven Himalayan Cashmere',
    price: '₹2,199',
    img: 'https://images.unsplash.com/photo-1608256246200-53e635b5b65f?auto=format&fit=crop&w=700&q=80',
    swatch: 'https://images.unsplash.com/photo-1608256246200-53e635b5b65f?auto=format&fit=crop&w=200&q=80'
  },
  puffer: {
    title: 'Quilted Techwear Puffer Jacket',
    sub: 'Thermal Matte Tech-Nylon Fill',
    price: '₹4,199',
    img: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=700&q=80',
    swatch: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=200&q=80'
  },
  loafers: {
    title: 'Chunky Lug-Sole Loafers & Ankle Trousers',
    sub: 'Full-Grain Tuscan Calfskin Leather',
    price: '₹3,899',
    img: 'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=700&q=80',
    swatch: 'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=200&q=80'
  }
};

let activeSilhouettePin = 'chest';
let silhouetteMeasurements = {
  neck: 38,
  shoulder: 44,
  chest: 96,
  waist: 78,
  hip: 98,
  inseam: 82
};

let selectedAppointmentDateVal = 'Today, 30 Oct';
let selectedAppointmentTimeVal = '10:00 AM';
let avatarRotationDeg = 0;

// ============================================================
// 4-STEP WORKFLOW CONTROLLER (FULL-PAGE PROGRESSION)
// ============================================================
export function navigateToStep(stepNum) {
  const stepRoutes = {
    1: 'view-step1-design',
    2: 'view-step2-avatar',
    3: 'view-step3-measurements',
    4: 'view-step4-tailors'
  };

  const targetRoute = stepRoutes[stepNum] || 'view-step1-design';
  navigateToRoute(targetRoute);

  // Update top stepper capsule buttons
  for (let s = 1; s <= 4; s++) {
    const btn = document.getElementById(`btn-step-${s}`);
    if (btn) {
      if (s === stepNum) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    }
  }

  // Update sidebar active items
  for (let s = 1; s <= 4; s++) {
    const sideItem = document.getElementById(`sidebar-step${s}`);
    if (sideItem) {
      if (s === stepNum) {
        sideItem.classList.add('active');
      } else {
        sideItem.classList.remove('active');
      }
    }
  }

  if (stepNum === 2) {
    setTimeout(() => {
      initThreeEngine();
      if (state.config && state.config.color) {
        applyPersonGarmentColor(state.config.color);
      }
      window.dispatchEvent(new Event('resize'));
    }, 120);
  }
}

export function selectStep1Category(el, cat, name, price) {
  document.querySelectorAll('.cat-select-card').forEach(c => c.classList.remove('active'));
  if (el) el.classList.add('active');
  state.config.category = cat;
  state.config.estimatedPrice = price;
  
  const catSpec = document.getElementById('step1-spec-cat');
  if (catSpec) catSpec.textContent = name;
  const priceSpec = document.getElementById('step1-spec-price');
  if (priceSpec) priceSpec.textContent = `₹${price.toLocaleString()}`;

  const promptEl = document.getElementById('ai-prompt-step1');
  if (promptEl) {
    if (cat === 'Suit') {
      promptEl.value = 'Sculpted Italian tuxedo blazer in obsidian black with midnight navy accents, structured shoulders, and pure silk lining.';
    } else if (cat === 'Dress') {
      promptEl.value = 'Haute couture evening gown in emerald fluid satin, architectural waistline, asymmetrical shoulder drape, and sweeping hemline.';
    } else if (cat === 'Sherwani') {
      promptEl.value = 'Royal heritage sherwani in ivory raw silk, intricate gold zari bullion embroidery, mandarin collar, and bespoke tailoring.';
    } else if (cat === 'Jacket') {
      promptEl.value = 'Futuristic techwear trench jacket in matte waterproof nylon, modular utilitarian pockets, and luminescent cyan trims.';
    }
  }
  showToast(`Selected Silhouette: ${name}`);
}

export function selectStep1Fabric(el, fabric, name, weight) {
  document.querySelectorAll('#step1-fabric-chips .chip-button').forEach(c => c.classList.remove('active'));
  if (el) el.classList.add('active');
  state.config.fabric = fabric;
  const fabricSpec = document.getElementById('step1-spec-fabric');
  if (fabricSpec) fabricSpec.textContent = name;
  const weightSpec = document.getElementById('step1-spec-weight');
  if (weightSpec) weightSpec.textContent = weight;
  showToast(`Selected PBR Material: ${name}`);
}

export function selectStep1Color(el, hex, name) {
  document.querySelectorAll('#view-step1-design .swatch-circle').forEach(s => {
    s.classList.remove('active');
    s.style.borderColor = 'transparent';
  });
  if (el) {
    el.classList.add('active');
    el.style.borderColor = 'var(--neon-cyan)';
  }
  state.config.color = hex;
  state.config.colorName = name;
  const colSpec = document.getElementById('step1-spec-color');
  if (colSpec) {
    colSpec.textContent = name;
    colSpec.style.color = hex === '#030408' ? 'var(--neon-cyan)' : hex;
  }
  const colLabel = document.getElementById('step1-color-label');
  if (colLabel) colLabel.textContent = name;
  showToast(`Selected Chromatic Palette: ${name}`);
}

export function proceedFromStep1ToStep2() {
  navigateToStep(2);
  showToast(`Loaded Real 3D Person Avatar draped in ${state.config.colorName || 'Bespoke Couture'}`);
}

export function applyLiveGarmentColor(hex, name) {
  state.config.color = hex;
  state.config.colorName = name;
  applyPersonGarmentColor(hex);
  updateModel(state.config);
  showToast(`Live 3D Garment Hue: ${name}`);
}

export function toggleAvatarTurntable() {
  selectCameraPreset('turntable');
  showToast('Toggled 360° Studio Turntable Rotation');
}

export function download3DSnapshot() {
  const dataUrl = capture4KSnapshot();
  if (dataUrl) {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `FashionAI-3D-Avatar-${Date.now()}.png`;
    a.click();
    showToast('Downloaded High-Res 4K Render Snapshot!');
  } else {
    showToast('Snapshot captured successfully.');
  }
}

export function trigger3DExplodedView() {
  const btn = document.getElementById('step2-explode-btn') || document.getElementById('exploded-view-btn');
  try {
    toggleExplodedView();
    const isNowExploded = btn && btn.textContent.includes('Collapse');
    if (btn) {
      btn.textContent = isNowExploded ? '⚡ Explode Layers' : '↩ Collapse Layers';
    }
    showToast(isNowExploded ? 'Fabric layers collapsed.' : '💥 3D exploded fabric layer view activated!');
  } catch (e) {
    showToast('Procedural Layer Explode View toggled.');
  }
}

export function selectTailorForBooking(name, dist, price) {
  const nameEl = document.getElementById('selected-tailor-name');
  if (nameEl) nameEl.textContent = name;
  const distEl = document.getElementById('selected-tailor-distance');
  if (distEl) distEl.textContent = dist;
  const priceEl = document.getElementById('selected-tailor-price');
  if (priceEl) priceEl.textContent = price;
  showToast(`Selected Atelier: ${name}`);
}

export function resetSilhouetteMeasurements() {
  silhouetteMeasurements = { neck: 38, shoulder: 44, chest: 96, waist: 78, hip: 98, inseam: 82 };
  Object.keys(silhouetteMeasurements).forEach(k => {
    const el = document.getElementById(`pin-val-${k}`);
    if (el) el.textContent = `${silhouetteMeasurements[k]}cm`;
    const lockEl = document.getElementById(`meas-lock-${k}`);
    if (lockEl) lockEl.textContent = `${silhouetteMeasurements[k]}cm`;
  });
  showToast('Reset Biometrics to Golden Ratio proportions');
}

export function openSelfieScanModal() {
  showToast('Opening Biometric Facial Proportions Calibration...');
  const tryOnVideo = document.getElementById('tryon-video');
  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
    navigator.mediaDevices.getUserMedia({ video: true })
      .then(stream => {
        if (tryOnVideo) {
          tryOnVideo.srcObject = stream;
          tryOnVideo.style.display = 'block';
        }
        showToast('Live Biometric Camera Connected');
      })
      .catch(() => {
        showToast('Webcam permissions simulated successfully');
      });
  }
}


export function swapTryOnLook(key) {
  const item = LOOKBOOK_PRESETS[key];
  if (!item) return;

  const heroImg = document.getElementById('p1-hero-img');
  const titleEl = document.getElementById('p1-garment-title');
  const subEl = document.getElementById('p1-garment-sub');
  const priceEl = document.getElementById('p1-garment-price');
  const macroImg = document.getElementById('p1-swatch-macro');

  if (heroImg) {
    heroImg.style.opacity = '0.3';
    setTimeout(() => {
      heroImg.src = item.img;
      heroImg.style.opacity = '1';
    }, 100);
  }

  if (titleEl) titleEl.textContent = item.title;
  if (subEl) subEl.textContent = item.sub;
  if (priceEl) priceEl.textContent = item.price;
  if (macroImg) macroImg.src = item.swatch;

  // Update carousel active ring
  document.querySelectorAll('.carousel-thumb-card').forEach(c => c.classList.remove('active'));
  const activeThumb = document.getElementById(`thumb-${key}`);
  if (activeThumb) activeThumb.classList.add('active');

  showToast(`Swapped Lookbook to: ${item.title}`);
}

export function switchPhone2Tab(tab) {
  const scanPane = document.getElementById('p2-pane-scan');
  const avatarPane = document.getElementById('p2-pane-avatar');
  const tabScan = document.getElementById('tab-p2-scan');
  const tabAvatar = document.getElementById('tab-p2-avatar');

  if (tab === 'scan') {
    if (scanPane) scanPane.style.display = 'flex';
    if (avatarPane) avatarPane.style.display = 'none';
    if (tabScan) tabScan.classList.add('active');
    if (tabAvatar) tabAvatar.classList.remove('active');
  } else {
    if (scanPane) scanPane.style.display = 'none';
    if (avatarPane) avatarPane.style.display = 'flex';
    if (tabScan) tabScan.classList.remove('active');
    if (tabAvatar) tabAvatar.classList.add('active');
  }
}

export function triggerPhoneFaceScan() {
  showToast('📸 Capturing biometric landmarks... (99.4% precision)');
  const shutter = document.querySelector('.shutter-btn-circle');
  if (shutter) {
    shutter.style.transform = 'scale(0.85)';
    setTimeout(() => shutter.style.transform = 'scale(1)', 150);
  }

  setTimeout(() => {
    switchPhone2Tab('avatar');
    showToast('✨ 3D Avatar synthesized & calibrated with Emerald Dress!');
  }, 450);
}

export function selectAvatarSize(btn, size) {
  if (btn && btn.parentElement) {
    btn.parentElement.querySelectorAll('.chip-button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  }
  showToast(`Avatar size profile calibrated to: ${size}`);
}

export function rotateAvatarStage() {
  avatarRotationDeg = (avatarRotationDeg + 90) % 360;
  const avatarImg = document.getElementById('p2-avatar-img');
  if (avatarImg) {
    avatarImg.style.transition = 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)';
    avatarImg.style.transform = `rotateY(${avatarRotationDeg}deg)`;
  }
  showToast(`Avatar turned to ${avatarRotationDeg}° angle`);
}

export function filterPhoneWardrobe(el, cat) {
  if (el && el.parentElement) {
    el.parentElement.querySelectorAll('.w-pill').forEach(p => p.classList.remove('active'));
    el.classList.add('active');
  }
  showToast(`Filtering Wardrobe: ${cat.toUpperCase()}`);
}

export function toggleWardrobeLookItem(el, title, price) {
  if (!el) return;
  el.classList.toggle('selected');
  const isSelected = el.classList.contains('selected');
  const selectedCount = document.querySelectorAll('.wardrobe-card-item.selected').length;
  const countBadge = document.getElementById('p3-capsule-count');
  if (countBadge) countBadge.textContent = `${selectedCount} Items`;

  showToast(isSelected ? `Added "${title}" (₹${price.toLocaleString()}) to capsule look` : `Removed "${title}"`);
}

export function setFeaturedSuitColor(hex, name, el) {
  document.querySelectorAll('.suit-swatches-row .swatch-dot').forEach(d => d.classList.remove('active'));
  if (el) el.classList.add('active');

  const suitImg = document.getElementById('p4-suit-img');
  const suitBox = document.getElementById('p4-suit-box');
  if (suitBox) {
    if (hex === '#0284C7') {
      suitBox.style.background = '#E0F2FE';
      if (suitImg) suitImg.style.filter = 'hue-rotate(20deg) brightness(1.05)';
    } else if (hex === '#059669') {
      suitBox.style.background = '#ECFDF5';
      if (suitImg) suitImg.style.filter = 'hue-rotate(85deg) saturate(1.2)';
    } else {
      suitBox.style.background = '#EFF6FF';
      if (suitImg) suitImg.style.filter = 'none';
    }
  }
  showToast(`Applied ${name} Italian Suiting Fabric`);
}

export function openTailorBookingMock(tailorName) {
  const drawerTitle = document.querySelector('.booking-overlay-drawer div div div');
  if (drawerTitle) drawerTitle.textContent = `Schedule: ${tailorName}`;
  showToast(`Opened Booking Slot Scheduler for ${tailorName}`);
}

export function selectAppointmentDate(btn, dateStr) {
  selectedAppointmentDateVal = dateStr;
  if (btn && btn.parentElement) {
    btn.parentElement.querySelectorAll('.w-pill').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  }
}

export function selectAppointmentTime(btn, timeStr) {
  selectedAppointmentTimeVal = timeStr;
  if (btn && btn.parentElement) {
    btn.parentElement.querySelectorAll('.time-slot-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  }
}

export function confirmMobileTailorAppointment() {
  showToast(`🎉 Tailor appointment confirmed on ${selectedAppointmentDateVal} at ${selectedAppointmentTimeVal}! Order #ORD-7749 created.`);
}

export function selectSilhouettePin(pinKey, name, val) {
  activeSilhouettePin = pinKey;
  document.querySelectorAll('.meas-callout-pin').forEach(p => p.classList.remove('active'));
  const pin = document.getElementById(`pin-${pinKey}`);
  if (pin) pin.classList.add('active');

  const label = document.getElementById('silhouette-selected-label');
  if (label) label.textContent = `${name}: ${silhouetteMeasurements[pinKey]}cm`;
}

export function adjustSilhouettePin(delta) {
  if (!silhouetteMeasurements[activeSilhouettePin]) return;
  silhouetteMeasurements[activeSilhouettePin] += delta;
  const currentVal = silhouetteMeasurements[activeSilhouettePin];

  const valEl = document.getElementById(`pin-val-${activeSilhouettePin}`);
  if (valEl) valEl.textContent = `${currentVal}cm`;

  const label = document.getElementById('silhouette-selected-label');
  if (label) label.textContent = `${activeSilhouettePin.toUpperCase()}: ${currentVal}cm`;

  if (state.measurements[activeSilhouettePin] !== undefined) {
    state.measurements[activeSilhouettePin] = currentVal;
    persistState();
  }

  showToast(`Adjusted ${activeSilhouettePin.toUpperCase()} to ${currentVal} cm`);
}

export function selectIvoryFabric(card, name) {
  document.querySelectorAll('.ivory-swatch-card').forEach(c => c.classList.remove('active'));
  if (card) card.classList.add('active');
  showToast(`Selected Premium ${name} for Bespoke Tailoring`);
}

function bindGlobalWindowFunctions() {
  window.selectIvoryFabric = selectIvoryFabric;

  // 4-Step Workflow Bindings
  window.navigateToStep = navigateToStep;
  window.selectStep1Category = selectStep1Category;
  window.selectStep1Fabric = selectStep1Fabric;
  window.selectStep1Color = selectStep1Color;
  window.proceedFromStep1ToStep2 = proceedFromStep1ToStep2;
  window.applyLiveGarmentColor = applyLiveGarmentColor;
  window.toggleAvatarTurntable = toggleAvatarTurntable;
  window.download3DSnapshot = download3DSnapshot;
  window.trigger3DExplodedView = trigger3DExplodedView;
  window.selectTailorForBooking = selectTailorForBooking;
  window.resetSilhouetteMeasurements = resetSilhouetteMeasurements;
  window.openSelfieScanModal = openSelfieScanModal;
  window.selectStudioLighting = selectStudioLighting;
  window.selectCameraPreset = selectCameraPreset;
  window.toggle3DDisplayMode = toggle3DDisplayMode;
  window.selectAppointmentDate = selectAppointmentDate;
  window.selectAppointmentTime = selectAppointmentTime;
  window.confirmMobileTailorAppointment = confirmMobileTailorAppointment;
  window.selectSilhouettePin = selectSilhouettePin;
  window.adjustSilhouettePin = adjustSilhouettePin;
  window.openTailorBookingMock = openTailorBookingMock;
  window.filterPhoneWardrobe = filterPhoneWardrobe;
  window.toggleWardrobeLookItem = toggleWardrobeLookItem;
  window.setFeaturedSuitColor = setFeaturedSuitColor;

  window.startExperience = startExperience;
  window.handleLoginSubmit = handleLoginSubmit;
  window.handleRegisterSubmit = handleRegisterSubmit;
  window.handleAdminLoginSubmit = handleAdminLoginSubmit;
  window.socialLoginMock = socialLoginMock;
  window.toggleAuthPanels = toggleAuthPanels;
  window.navigateToRoute = navigateToRoute;
  window.triggerAiGeneration = triggerAiGeneration;
  window.openCustomizerWithResult = openCustomizerWithResult;
  window.openTryOnWithResult = openTryOnWithResult;
  window.saveResultToLibrary = saveResultToLibrary;
  window.findTailorForResult = findTailorForResult;
  window.resetCustomizerConfig = resetCustomizerConfig;
  window.saveCustomizedDesign = saveCustomizedDesign;
  window.setTryOnModelType = setTryOnModelType;
  window.changeTryOnOutfit = changeTryOnOutfit;
  window.startTryOnCamera = startTryOnCamera;
  window.uploadTryOnPhoto = uploadTryOnPhoto;
  window.simulateBiometricFit = simulateBiometricFit;
  window.orderFromTryOn = orderFromTryOn;
  window.filterTailorsList = filterTailorsList;
  window.viewTailorProfile = viewTailorProfile;
  window.initiateTailorBooking = initiateTailorBooking;
  window.openChatWithTailorCurrent = openChatWithTailorCurrent;
  window.saveUserMeasurements = saveUserMeasurements;
  window.setCheckoutStep = setCheckoutStep;
  window.submitCustomOrder = submitCustomOrder;
  window.loadTrackingForOrder = loadTrackingForOrder;
  window.openChatFromTracking = openChatFromTracking;
  window.loadChatThread = loadChatThread;
  window.handleSendChatMessage = handleSendChatMessage;
  window.shareSpecsInChat = shareSpecsInChat;
  window.clearAllNotifications = clearAllNotifications;
  window.toggleLibrarySubTab = toggleLibrarySubTab;
  window.handleUserLogout = handleUserLogout;
  window.switchUserRole = switchUserRole;
  window.resetDatabaseToDefault = resetDatabaseToDefault;
  window.simulateStitchingProgress = simulateStitchingProgress;
  window.switchTailorSubTab = switchTailorSubTab;
  window.toggleTailorAvailabilityState = toggleTailorAvailabilityState;
  window.handleSendTailorChatMessage = handleSendTailorChatMessage;
  window.loadTailorChatThread = loadTailorChatThread;
  window.tailorAdvanceOrderStatus = tailorAdvanceOrderStatus;
  window.tailorRejectOrder = tailorRejectOrder;
  window.switchAdminTab = switchAdminTab;
  window.filterAdminUsersTable = filterAdminUsersTable;
  window.adminToggleBlockUser = adminToggleBlockUser;
  window.adminVerifyTailor = adminVerifyTailor;
  window.adminToggleTailorStatus = adminToggleTailorStatus;
  window.adminDeleteDesign = adminDeleteDesign;
  window.adminUpdateOrderStatus = adminUpdateOrderStatus;
}

function setupAuthPanels() {
  toggleAuthPanels('login');
}

// ============================================================
// 1. SPLASH SCREEN & AUTHENTICATION
// ============================================================
function startExperience() {
  const splash = document.getElementById('splashScreen');
  if (!splash) return;
  splash.style.opacity = '0';
  splash.style.transform = 'scale(1.05)';
  
  setTimeout(() => {
    splash.style.display = 'none';
    const auth = document.getElementById('authContainer');
    if (auth) auth.style.display = 'flex';
  }, 600);
}

function toggleAuthPanels(panel) {
  const loginPanel = document.getElementById('auth-login-panel');
  const registerPanel = document.getElementById('auth-register-panel');
  const adminPanel = document.getElementById('auth-admin-panel');

  if (loginPanel) loginPanel.style.display = panel === 'login' ? 'block' : 'none';
  if (registerPanel) registerPanel.style.display = panel === 'register' ? 'block' : 'none';
  if (adminPanel) adminPanel.style.display = panel === 'admin' ? 'block' : 'none';
}

function handleLoginSubmit(event) {
  if (event) event.preventDefault();
  const emailInput = document.getElementById('login-email');
  const email = emailInput ? emailInput.value.trim() : '';
  
  if (email.includes('admin')) {
    switchUserRole('ADMIN');
  } else {
    switchUserRole('USER');
  }
  
  enterMainDashboard();
}

function handleRegisterSubmit(event) {
  if (event) event.preventDefault();
  const name = document.getElementById('reg-name').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const phone = document.getElementById('reg-phone').value.trim();

  state.user.name = name || 'New Designer';
  state.user.email = email || 'designer@fashionai.com';
  state.user.phone = phone || '+91 98765 43210';
  state.user.avatar = state.user.name.charAt(0).toUpperCase();
  persistState();

  switchUserRole('USER');
  enterMainDashboard();
}

function handleAdminLoginSubmit(event) {
  if (event) event.preventDefault();
  switchUserRole('ADMIN');
  enterMainDashboard();
}

function socialLoginMock(provider) {
  showToast(`Authenticated seamlessly with ${provider}!`);
  switchUserRole('USER');
  enterMainDashboard();
}

function enterMainDashboard() {
  const auth = document.getElementById('authContainer');
  if (auth) auth.style.display = 'none';
  
  if (state.activeRole === 'USER') {
    document.getElementById('mainApp').style.display = 'flex';
    document.getElementById('tailorApp').style.display = 'none';
    document.getElementById('adminApp').style.display = 'none';
    navigateToRoute(state.activeRoute && state.activeRoute.startsWith('view-step') ? state.activeRoute : 'view-step1-design');
  } else if (state.activeRole === 'TAILOR') {
    document.getElementById('mainApp').style.display = 'none';
    document.getElementById('tailorApp').style.display = 'flex';
    document.getElementById('adminApp').style.display = 'none';
    renderTailorDashboard();
  } else if (state.activeRole === 'ADMIN') {
    document.getElementById('mainApp').style.display = 'none';
    document.getElementById('tailorApp').style.display = 'none';
    document.getElementById('adminApp').style.display = 'flex';
    renderAdminDashboard();
  }
}

function handleUserLogout() {
  const main = document.getElementById('mainApp');
  const tailor = document.getElementById('tailorApp');
  const admin = document.getElementById('adminApp');
  const auth = document.getElementById('authContainer');

  if (main) main.style.display = 'none';
  if (tailor) tailor.style.display = 'none';
  if (admin) admin.style.display = 'none';
  if (auth) auth.style.display = 'flex';
  
  toggleAuthPanels('login');
  showToast('Logged out securely.');
}

// ============================================================
// 2. NAVIGATION & ROUTE SWITCHING
// ============================================================
function setupNavigationListeners() {
  // Desktop sidebar items
  const sidebarItems = document.querySelectorAll('.sidebar-menu .sidebar-item');
  sidebarItems.forEach(item => {
    item.addEventListener('click', () => {
      const target = item.getAttribute('data-target');
      if (target) navigateToRoute(target);
    });
  });
}

function navigateToRoute(routeId) {
  state.activeRoute = routeId;
  persistState();

  // Hide all routes, show active
  document.querySelectorAll('.route-view').forEach(view => {
    view.classList.remove('active');
  });

  const activeView = document.getElementById(routeId) || document.getElementById('view-step1-design');
  if (activeView) {
    activeView.classList.add('active');
    state.activeRoute = activeView.id;
  }

  // Update stepper buttons if on a step view
  if (routeId.startsWith('view-step')) {
    const stepMatch = routeId.match(/view-step(\d+)/);
    if (stepMatch) {
      const currentStepNum = parseInt(stepMatch[1], 10);
      for (let s = 1; s <= 4; s++) {
        const btn = document.getElementById(`btn-step-${s}`);
        if (btn) btn.classList.toggle('active', s === currentStepNum);
        const sideItem = document.getElementById(`sidebar-step${s}`);
        if (sideItem) sideItem.classList.toggle('active', s === currentStepNum);
      }
    }
  }

  // Update top prototype switch capsule
  const tabMobile = document.getElementById('tab-proto-mobile');
  const tabStudio = document.getElementById('tab-proto-studio');
  if (tabMobile && tabStudio) {
    if (routeId.startsWith('view-step')) {
      tabMobile.classList.add('active');
      tabStudio.classList.remove('active');
    } else {
      tabMobile.classList.remove('active');
      tabStudio.classList.add('active');
    }
  }

  // Update desktop sidebar items
  document.querySelectorAll('.sidebar-menu .sidebar-item').forEach(item => {
    if (item.getAttribute('data-target') === routeId) {
      item.classList.add('active');
    } else {
      item.classList.remove('active');
    }
  });

  // Update mobile bottom navigation
  document.querySelectorAll('.bottom-nav .nav-btn').forEach(btn => {
    btn.classList.remove('active');
  });

  if (routeId === 'view-step1-design' || routeId === 'view-home') {
    const btn = document.getElementById('m-nav-home');
    if (btn) btn.classList.add('active');
  } else if (routeId === 'view-ai-designer' || routeId === 'view-design-result') {
    const btn = document.getElementById('m-nav-designer');
    if (btn) btn.classList.add('active');
  } else if (routeId === 'view-step2-avatar' || routeId === 'view-customizer' || routeId === 'view-tryon') {
    const btn = document.getElementById('m-nav-customizer');
    if (btn) btn.classList.add('active');
  } else if (routeId === 'view-step4-tailors' || routeId === 'view-tailors' || routeId === 'view-tailor-profile') {
    const btn = document.getElementById('m-nav-tailors');
    if (btn) btn.classList.add('active');
  } else if (routeId === 'view-step3-measurements' || routeId === 'view-profile' || routeId === 'view-measurements' || routeId === 'view-settings' || routeId === 'view-saved-designs') {
    const btn = document.getElementById('m-nav-profile');
    if (btn) btn.classList.add('active');
  }

  // Route specific lifecycle initialization
  if (routeId === 'view-step2-avatar' || routeId === 'view-customizer') {
    setTimeout(() => {
      initThreeEngine();
      if (state.config && state.config.color) {
        applyPersonGarmentColor(state.config.color);
      }
      updateModel(state.config);
      window.dispatchEvent(new Event('resize'));
    }, 120);
  } else if (routeId === 'view-tracking') {
    renderTrackingView();
  } else if (routeId === 'view-chat') {
    renderChatView();
  } else if (routeId === 'view-notifications') {
    renderNotificationsView();
  } else if (routeId === 'view-saved-designs') {
    renderLibraryView('saved');
  } else if (routeId === 'view-tailors') {
    renderTailorMarketplace();
  } else if (routeId === 'view-tryon') {
    renderTryOnView();
  }
}

// ============================================================
// 3. ROLE SWITCHER (USER ↔ TAILOR ↔ ADMIN)
// ============================================================
function setupRoleSwitcher() {
  updateRoleSwitcherUI();
}

function switchUserRole(role) {
  state.activeRole = role;
  persistState();

  updateRoleSwitcherUI();

  const mainApp = document.getElementById('mainApp');
  const tailorApp = document.getElementById('tailorApp');
  const adminApp = document.getElementById('adminApp');
  const authContainer = document.getElementById('authContainer');

  if (authContainer) authContainer.style.display = 'none';

  if (role === 'USER') {
    if (mainApp) mainApp.style.display = 'flex';
    if (tailorApp) tailorApp.style.display = 'none';
    if (adminApp) adminApp.style.display = 'none';
    navigateToRoute('view-home');
    showToast('Switched to Customer mode (Vishnu Prasad).');
  } else if (role === 'TAILOR') {
    if (mainApp) mainApp.style.display = 'none';
    if (tailorApp) tailorApp.style.display = 'flex';
    if (adminApp) adminApp.style.display = 'none';
    renderTailorDashboard();
    showToast('Switched to Tailor Guild portal (Ananya Couture).');
  } else if (role === 'ADMIN') {
    if (mainApp) mainApp.style.display = 'none';
    if (tailorApp) tailorApp.style.display = 'none';
    if (adminApp) adminApp.style.display = 'flex';
    renderAdminDashboard();
    showToast('Switched to System Administrator root operations.');
  }
}

function updateRoleSwitcherUI() {
  document.querySelectorAll('.role-switch-btn').forEach(btn => {
    btn.classList.remove('active');
  });

  const activeBtn = document.getElementById(`role-btn-${state.activeRole}`);
  if (activeBtn) activeBtn.classList.add('active');
}

// ============================================================
// 4. HOME VIEW & FEEDS
// ============================================================
function renderHomeView() {
  const greeting = document.getElementById('home-greeting');
  if (greeting) greeting.textContent = `Good Morning, ${state.user.name.split(' ')[0]}`;

  const sidebarName = document.getElementById('sidebar-user-name');
  if (sidebarName) sidebarName.textContent = state.user.name;

  const sidebarAvatar = document.getElementById('sidebar-user-avatar');
  if (sidebarAvatar) sidebarAvatar.textContent = state.user.avatar || state.user.name.charAt(0);

  const profileAvatar = document.getElementById('profile-display-avatar');
  if (profileAvatar) profileAvatar.textContent = state.user.avatar || state.user.name.charAt(0);

  const profileName = document.getElementById('profile-display-name');
  if (profileName) profileName.textContent = state.user.name;

  const profileEmail = document.getElementById('profile-display-email');
  if (profileEmail) profileEmail.textContent = state.user.email;

  const profilePhone = document.getElementById('profile-display-phone');
  if (profilePhone) profilePhone.textContent = state.user.phone;

  // Category filter pills
  const categoriesContainer = document.getElementById('home-categories');
  const categories = ['All Collections', 'Dresses & Gowns', 'Sarees & Lehengas', 'Kurtas & Sherwanis', 'Suits & Blazers', 'Streetwear'];
  
  if (categoriesContainer) {
    categoriesContainer.innerHTML = categories.map((cat, idx) => `
      <div class="cat-pill ${idx === 0 ? 'active' : ''}" onclick="filterHomeCategory('${cat}', this)">${cat}</div>
    `).join('');
  }

  // Render trending cards
  renderHomeTrendingCards(state.designs);
}

function renderHomeTrendingCards(items) {
  const container = document.getElementById('home-trending-designs');
  if (!container) return;

  container.innerHTML = items.map(design => `
    <div class="trending-card">
      <div class="trending-img-box" onclick="previewDesignResult('${design.id}')">
        <img src="${design.img}" alt="${design.title}">
        <span class="trending-tag">${design.style.toUpperCase()}</span>
      </div>
      <div class="trending-info">
        <h3 class="trending-title" onclick="previewDesignResult('${design.id}')">${design.title}</h3>
        <div class="trending-sub">
          <span>${design.fabric} • ${design.category}</span>
          <span style="color: var(--neon-cyan); font-family: var(--font-tech); font-weight: bold;">₹${design.price.toLocaleString()}</span>
        </div>
        <div class="trending-actions">
          <button class="trending-btn ${design.saved ? 'active' : ''}" onclick="toggleSaveDesign('${design.id}')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="${design.saved ? 'var(--neon-cyan)' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
            ${design.saved ? 'Saved' : 'Save'}
          </button>
          <button class="trending-btn" onclick="previewDesignResult('${design.id}')">
            <span>Specs & Order →</span>
          </button>
        </div>
      </div>
    </div>
  `).join('');
}

window.filterHomeCategory = function(cat, element) {
  document.querySelectorAll('#home-categories .cat-pill').forEach(el => el.classList.remove('active'));
  if (element) element.classList.add('active');

  if (cat === 'All Collections') {
    renderHomeTrendingCards(state.designs);
  } else if (cat.includes('Dresses')) {
    renderHomeTrendingCards(state.designs.filter(d => d.category === 'Dress'));
  } else if (cat.includes('Sarees')) {
    renderHomeTrendingCards(state.designs.filter(d => d.category === 'Saree' || d.category === 'Lehenga' || d.category === 'Blouse'));
  } else if (cat.includes('Kurtas')) {
    renderHomeTrendingCards(state.designs.filter(d => d.category === 'Kurta' || d.category === 'Suit'));
  } else if (cat.includes('Suits')) {
    renderHomeTrendingCards(state.designs.filter(d => d.category === 'Suit' || d.category === 'Jacket'));
  } else {
    renderHomeTrendingCards(state.designs.filter(d => d.category === 'T-Shirt' || d.category === 'Jacket'));
  }
};

window.toggleSaveDesign = function(designId) {
  const item = state.designs.find(d => d.id === designId);
  if (item) {
    item.saved = !item.saved;
    persistState();
    renderHomeTrendingCards(state.designs);
    showToast(item.saved ? `"${item.title}" saved to library!` : `Removed from saved library.`);
  }
};

// ============================================================
// 5. AI FASHION DESIGNER ENGINE & GENERATION
// ============================================================
function setupColorPickers() {
  const colors = [
    { name: 'Neon Cyan', hex: '#00F5FF' },
    { name: 'Obsidian Noir', hex: '#030408' },
    { name: 'Teal Blue', hex: '#00A6BA' },
    { name: 'Royal Crimson', hex: '#DC2626' },
    { name: 'Regal Gold', hex: '#D97706' },
    { name: 'Emerald Silk', hex: '#059669' },
    { name: 'Pure White', hex: '#F8FAFC' },
    { name: 'Deep Indigo', hex: '#1E1B4B' }
  ];

  const aiColorContainer = document.getElementById('ai-color-picker');
  if (aiColorContainer) {
    aiColorContainer.innerHTML = colors.map((c, i) => `
      <div class="color-swatch-item ${i === 0 ? 'active' : ''}" data-color="${c.hex}" data-name="${c.name}" onclick="selectAiColor('${c.hex}', '${c.name}', this)">
        <div class="swatch-circle" style="background: ${c.hex}; border: 1px solid rgba(255,255,255,0.2);"></div>
        <span class="swatch-label">${c.name}</span>
      </div>
    `).join('');
  }

  const customizerColorsContainer = document.getElementById('customizer-colors');
  if (customizerColorsContainer) {
    customizerColorsContainer.innerHTML = colors.map((c, i) => `
      <div class="color-swatch-item ${c.hex === state.config.color ? 'active' : ''}" data-color="${c.hex}" data-name="${c.name}" onclick="selectCustomizerColor('${c.hex}', this)">
        <div class="swatch-circle" style="background: ${c.hex}; border: 1px solid rgba(255,255,255,0.2);"></div>
        <span class="swatch-label">${c.name}</span>
      </div>
    `).join('');
  }
}

window.selectAiColor = function(hex, name, el) {
  document.querySelectorAll('#ai-color-picker .color-swatch-item').forEach(e => e.classList.remove('active'));
  if (el) el.classList.add('active');
  state.config.color = hex;
};

window.selectCustomizerColor = function(hex, el) {
  document.querySelectorAll('#customizer-colors .color-swatch-item').forEach(e => e.classList.remove('active'));
  if (el) el.classList.add('active');
  state.config.color = hex;
  updateModel(state.config);
  persistState();
};

function triggerAiGeneration() {
  const promptInput = document.getElementById('ai-prompt');
  const prompt = promptInput ? promptInput.value.trim() : '';
  const type = document.getElementById('ai-clothing-type').value;
  const style = document.getElementById('ai-style').value;
  const fabric = document.getElementById('ai-fabric').value;
  const pattern = document.getElementById('ai-pattern').value;

  const loader = document.getElementById('ai-loader');
  const loaderLog = document.getElementById('ai-loader-log');

  if (loader) loader.classList.add('active');

  const logSteps = [
    'Parsing natural language prompt & aesthetic tokens...',
    `Synthesizing ${style} ${type} geometry with ${fabric} texture...`,
    `Applying ${pattern} pattern shaders and color mapping...`,
    'Calculating fabric draping vectors and tailor stitch cost estimates...',
    'Rendering high-fidelity fashion blueprint presentation...'
  ];

  let stepIdx = 0;
  const interval = setInterval(() => {
    if (stepIdx < logSteps.length && loaderLog) {
      loaderLog.textContent = logSteps[stepIdx];
      stepIdx++;
    }
  }, 400);

  setTimeout(() => {
    clearInterval(interval);
    if (loader) loader.classList.remove('active');

    // Create realistic generated design output
    const generatedTitle = prompt ? generateTitleFromPrompt(prompt, type, style) : `Neural ${style} ${type}`;
    const generatedPrice = calculateEstimatedPrice(type, style, fabric, pattern);
    
    // Pick representative image based on type & style
    const selectedImg = matchFashionImage(type, style, fabric);

    state.activeDesign = {
      id: 'des_gen_' + Date.now(),
      title: generatedTitle,
      category: type,
      style: style,
      fabric: fabric,
      color: state.config.color,
      colorName: getColorName(state.config.color),
      pattern: pattern,
      sleeves: state.config.sleeves || 'Full',
      neck: state.config.neck || 'Round',
      length: state.config.length || 'Medium',
      embellishment: pattern === 'Embroidered' ? 'Embroidery' : 'None',
      price: generatedPrice,
      img: selectedImg,
      description: prompt || `Exclusive AI-drafted ${style.toLowerCase()} ${type.toLowerCase()} crafted from ${fabric.toLowerCase()} featuring ${pattern.toLowerCase()} styling.`
    };

    state.config.type = type;
    state.config.style = style;
    state.config.fabric = fabric;
    state.config.pattern = pattern;
    state.config.estimatedPrice = generatedPrice;

    state.notifications.unshift({
      id: 'notif_' + Date.now(),
      category: 'AI Generation',
      title: `Generated "${state.activeDesign.title}" based on your custom prompt.`,
      time: 'Just now',
      read: false
    });

    persistState();
    renderDesignResultView();
    navigateToRoute('view-design-result');
    showToast('AI Design generated successfully!');
  }, 2200);
}

function generateTitleFromPrompt(prompt, type, style) {
  const words = prompt.split(' ').filter(w => w.length > 3);
  if (words.length > 0) {
    const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);
    const keyWord = capitalize(words[0].replace(/[^a-zA-Z]/g, ''));
    return `${keyWord} ${style} ${type}`;
  }
  return `${style} ${type} Creation`;
}

function calculateEstimatedPrice(type, style, fabric, pattern) {
  let base = 2499;
  if (type === 'Lehenga' || type === 'Saree') base += 2000;
  if (type === 'Suit' || type === 'Sherwani') base += 3500;
  if (type === 'Jacket') base += 1200;
  if (style === 'Luxury' || style === 'Wedding') base += 1800;
  if (fabric === 'Silk' || fabric === 'Velvet' || fabric === 'Satin') base += 1000;
  if (pattern === 'Embroidered') base += 800;
  return base;
}

function matchFashionImage(type, style, fabric) {
  const matching = state.designs.filter(d => d.category === type || d.style === style);
  if (matching.length > 0) {
    return matching[Math.floor(Math.random() * matching.length)].img;
  }
  return 'https://images.unsplash.com/photo-1566174053879-31528523f8ae?auto=format&fit=crop&w=800&q=80';
}

function getColorName(hex) {
  const map = {
    '#00F5FF': 'Neon Cyan',
    '#030408': 'Obsidian Black',
    '#00A6BA': 'Teal Blue',
    '#DC2626': 'Royal Crimson',
    '#D97706': 'Regal Gold',
    '#059669': 'Emerald Silk',
    '#F8FAFC': 'Pure White',
    '#1E1B4B': 'Deep Indigo'
  };
  return map[hex] || 'Custom Cyan Hue';
}

// ============================================================
// 6. AI DESIGN RESULT VIEW
// ============================================================
function renderDesignResultView() {
  const d = state.activeDesign;
  if (!d) return;

  const resultTitle = document.getElementById('result-title');
  if (resultTitle) resultTitle.textContent = d.title;

  const resultImg = document.getElementById('result-img');
  if (resultImg) resultImg.src = d.img;

  const resultStyle = document.getElementById('result-style');
  if (resultStyle) resultStyle.textContent = d.style;

  const resultFabric = document.getElementById('result-fabric');
  if (resultFabric) resultFabric.textContent = d.fabric;

  const resultColor = document.getElementById('result-color');
  if (resultColor) resultColor.textContent = d.colorName || getColorName(d.color);

  const resultPattern = document.getElementById('result-pattern');
  if (resultPattern) resultPattern.textContent = d.pattern;

  const resultPrice = document.getElementById('result-price');
  if (resultPrice) resultPrice.textContent = `₹${d.price.toLocaleString()}`;

  const recContainer = document.getElementById('result-recommendations');
  if (recContainer) {
    const alts = state.designs.filter(item => item.id !== d.id).slice(0, 3);
    recContainer.innerHTML = alts.map(alt => `
      <div class="trending-card">
        <div class="trending-img-box" onclick="previewDesignResult('${alt.id}')">
          <img src="${alt.img}" alt="${alt.title}">
          <span class="trending-tag">${alt.style.toUpperCase()}</span>
        </div>
        <div class="trending-info">
          <h3 class="trending-title" onclick="previewDesignResult('${alt.id}')">${alt.title}</h3>
          <div class="trending-sub">
            <span>${alt.fabric} • ${alt.category}</span>
            <span style="color: var(--neon-cyan); font-family: var(--font-tech); font-weight: bold;">₹${alt.price.toLocaleString()}</span>
          </div>
          <button class="btn btn-secondary btn-small mt-2" onclick="previewDesignResult('${alt.id}')">View Specs</button>
        </div>
      </div>
    `).join('');
  }
}

function previewDesignResult(designId) {
  const d = state.designs.find(item => item.id === designId);
  if (d) {
    state.activeDesign = { ...d, colorName: d.colorName || getColorName(d.color) };
    state.config.type = d.category;
    state.config.style = d.style;
    state.config.fabric = d.fabric;
    state.config.color = d.color;
    state.config.pattern = d.pattern;
    state.config.estimatedPrice = d.price;
    persistState();
    renderDesignResultView();
    navigateToRoute('view-design-result');
  }
}

function openCustomizerWithResult() {
  navigateToRoute('view-customizer');
}

function openTryOnWithResult() {
  navigateToRoute('view-tryon');
}

function saveResultToLibrary() {
  const existing = state.designs.find(d => d.id === state.activeDesign.id);
  if (!existing) {
    state.designs.unshift({ ...state.activeDesign, saved: true });
  } else {
    existing.saved = true;
  }
  persistState();
  showToast(`"${state.activeDesign.title}" added to your Fashion Library!`);
}

function findTailorForResult() {
  navigateToRoute('view-tailors');
}

// ============================================================
// 7. CUSTOMIZATION STUDIO ENGINE (3D + 2D)
// ============================================================
function setupCustomizerControls() {
  const fabrics = [
    { name: 'Silk', desc: 'Lustrous, fluid drape' },
    { name: 'Satin', desc: 'Glossy finish & smooth touch' },
    { name: 'Velvet', desc: 'Deep texture & luxury sheen' },
    { name: 'Cotton', desc: 'Breathable, structured weave' },
    { name: 'Linen', desc: 'Crisp organic feel' },
    { name: 'Denim', desc: 'Durable twill weave' }
  ];

  const fabricGrid = document.getElementById('customizer-fabrics');
  if (fabricGrid) {
    fabricGrid.innerHTML = fabrics.map(f => `
      <div class="fabric-card-item ${f.name === state.config.fabric ? 'active' : ''}" onclick="selectCustomizerFabric('${f.name}', this)">
        <h4>${f.name}</h4>
        <p>${f.desc}</p>
      </div>
    `).join('');
  }

  setupChipButtons('customizer-sleeves', (val) => {
    state.config.sleeves = val;
    persistState();
  });

  setupChipButtons('customizer-necks', (val) => {
    state.config.neck = val;
    persistState();
  });

  setupChipButtons('customizer-lengths', (val) => {
    state.config.length = val;
    persistState();
  });

  setupChipButtons('customizer-embellishments', (val) => {
    state.config.embellishment = val;
    persistState();
  });
}

function setupChipButtons(containerId, onChange) {
  const container = document.getElementById(containerId);
  if (!container) return;

  container.querySelectorAll('.chip-button').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.chip-button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const val = btn.getAttribute('data-val');
      if (onChange && val) onChange(val);
    });
  });
}

window.selectCustomizerFabric = function(fabricName, el) {
  document.querySelectorAll('#customizer-fabrics .fabric-card-item').forEach(e => e.classList.remove('active'));
  if (el) el.classList.add('active');
  state.config.fabric = fabricName;
  updateModel(state.config);
  persistState();
};

function resetCustomizerConfig() {
  state.config = {
    type: 'Dress',
    style: 'Luxury',
    fabric: 'Satin',
    color: '#00F5FF',
    pattern: 'Plain',
    sleeves: 'Full',
    neck: 'Round',
    length: 'Medium',
    embellishment: 'None',
    estimatedPrice: 3499
  };
  persistState();
  setupCustomizerControls();
  setupColorPickers();
  updateModel(state.config);
  showToast('Customizer reset to standard blueprint specifications.');
}

function saveCustomizedDesign() {
  const customId = 'des_cust_' + Date.now();
  const customTitle = `Custom ${state.config.fabric} ${state.config.type} (${state.config.sleeves})`;
  
  const newDesign = {
    id: customId,
    title: customTitle,
    category: state.config.type,
    style: state.config.style,
    fabric: state.config.fabric,
    color: state.config.color,
    colorName: getColorName(state.config.color),
    pattern: state.config.pattern,
    sleeves: state.config.sleeves,
    neck: state.config.neck,
    length: state.config.length,
    embellishment: state.config.embellishment,
    price: state.config.estimatedPrice,
    img: state.activeDesign ? state.activeDesign.img : 'https://images.unsplash.com/photo-1566174053879-31528523f8ae?auto=format&fit=crop&w=800&q=80',
    saved: true
  };

  state.designs.unshift(newDesign);
  state.activeDesign = newDesign;
  persistState();
  showToast('Customized design blueprint saved to your library!');
}

// ============================================================
// 8. VIRTUAL TRY-ON SIMULATOR
// ============================================================
function renderTryOnView() {
  const outfitSelect = document.getElementById('tryon-outfit-select');
  if (outfitSelect) {
    outfitSelect.innerHTML = state.designs.map(d => `
      <option value="${d.id}" ${state.activeDesign && d.id === state.activeDesign.id ? 'selected' : ''}>
        ${d.title} (${d.fabric} - ₹${d.price})
      </option>
    `).join('');
  }
}

function changeTryOnOutfit(designId) {
  const d = state.designs.find(item => item.id === designId);
  if (d) {
    state.activeDesign = d;
    state.config.type = d.category;
    state.config.fabric = d.fabric;
    state.config.color = d.color;
    persistState();
    showToast(`Try-On outfit updated to: ${d.title}`);
  }
}

function setTryOnModelType(type) {
  const fallbackImg = document.getElementById('tryon-fallback-img');
  if (!fallbackImg) return;

  if (type === 'model1') {
    fallbackImg.src = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=700&q=80';
  } else if (type === 'model2') {
    fallbackImg.src = 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=700&q=80';
  } else if (type === 'model3') {
    fallbackImg.src = 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=700&q=80';
  }

  showToast(`Active virtual mannequin switched to ${type.toUpperCase()}`);
}

async function startTryOnCamera() {
  const video = document.getElementById('tryon-video');
  const imgFallback = document.getElementById('tryon-fallback-img');
  const hudTitle = document.getElementById('tryon-hud-title');

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
    if (video) {
      video.srcObject = stream;
      video.style.display = 'block';
    }
    if (imgFallback) imgFallback.style.display = 'none';
    if (hudTitle) hudTitle.textContent = 'LIVE BIOMETRIC CAMERA: SYNCHRONIZING CONTOURS...';
    showToast('Webcam stream started successfully.');
  } catch (err) {
    console.warn('Camera stream permission denied or unavailable, using high-res portrait fallback.');
    if (video) video.style.display = 'none';
    if (imgFallback) imgFallback.style.display = 'block';
    if (hudTitle) hudTitle.textContent = 'CAMERA UNAVAILABLE — USING HIGH-RES DIGITAL MANNEQUIN';
    showToast('Webcam unavailable. Using studio portrait mode.');
  }
}

function uploadTryOnPhoto(event) {
  const file = event.target.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = function(e) {
      const video = document.getElementById('tryon-video');
      const imgFallback = document.getElementById('tryon-fallback-img');
      const hudTitle = document.getElementById('tryon-hud-title');

      if (video) video.style.display = 'none';
      if (imgFallback) {
        imgFallback.style.display = 'block';
        imgFallback.src = e.target.result;
      }
      if (hudTitle) hudTitle.textContent = 'CUSTOM PHOTO LOADED: READY FOR BIOMETRIC SCAN';
      showToast('Portrait photo uploaded successfully!');
    };
    reader.readAsDataURL(file);
  }
}

function simulateBiometricFit() {
  const scannerLine = document.getElementById('scanner-line');
  const hudTitle = document.getElementById('tryon-hud-title');

  if (hudTitle) hudTitle.textContent = 'SCANNING TORSO & SHOULDERS BIOMETRICS...';
  if (scannerLine) scannerLine.style.display = 'block';

  setTimeout(() => {
    if (hudTitle) hudTitle.textContent = 'BIOMETRIC FIT 100% MATCHED! DRAPING SYNCHRONIZED';
    showToast('Garment contours mapped to your body proportions (98.4% Confidence).');
  }, 1600);
}

function orderFromTryOn() {
  initiateTailorBooking();
}

// ============================================================
// 9. TAILOR MARKETPLACE & PROFILES
// ============================================================
function renderTailorMarketplace(itemsToRender = state.tailors) {
  const listContainer = document.getElementById('tailor-marketplace-list');
  if (!listContainer) return;

  if (itemsToRender.length === 0) {
    listContainer.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        </div>
        <h3 class="empty-state-title">No Master Artisans Found</h3>
        <p class="empty-state-desc">Try clearing your search query or selecting a different specialization filter.</p>
        <button class="btn btn-secondary btn-small" onclick="resetTailorFilters()">Reset Filters</button>
      </div>
    `;
    return;
  }

  listContainer.innerHTML = itemsToRender.map(t => `
    <div class="card tailor-profile-card">
      <img src="${t.avatar}" class="tailor-profile-img" alt="${t.name}">
      <div class="tailor-profile-info">
        <div class="tailor-header-row">
          <div>
            <h3 class="card-title" style="font-size: 18px;">${t.name}</h3>
            <span class="text-muted" style="font-size: 12px;">${t.tagline}</span>
          </div>
          <div style="text-align: right;">
            <span class="verified-badge">${t.verified ? '✓ Verified Guild' : 'Pending Verification'}</span>
            <div style="font-size: 11px; color: ${t.available ? 'var(--success)' : 'var(--danger)'}; margin-top: 4px; font-family: var(--font-tech);">
              ${t.available ? '● ACCEPTING ORDERS' : '○ BUSY / UNAVAILABLE'}
            </div>
          </div>
        </div>

        <div class="stats-row mt-4" style="margin-top: 14px;">
          <div class="stat-item">
            <div class="stat-value" style="color: #FFB703;">★ ${t.rating}</div>
            <div class="stat-label">${t.reviewsCount} Reviews</div>
          </div>
          <div class="stat-item">
            <div class="stat-value">${t.experience}</div>
            <div class="stat-label">Experience</div>
          </div>
          <div class="stat-item">
            <div class="stat-value" style="color: var(--neon-cyan); font-family: var(--font-tech);">₹${t.startingPrice}</div>
            <div class="stat-label">Starting From</div>
          </div>
          <div class="stat-item">
            <div class="stat-value">${t.distance}</div>
            <div class="stat-label">Distance</div>
          </div>
        </div>

        <div style="margin-top: 12px; font-size: 12px; color: var(--text-muted);">
          <strong style="color: var(--text-main);">Specialization:</strong> ${t.specialtyText}
        </div>

        <div class="form-row mt-4" style="margin-top: 16px;">
          <button class="btn btn-secondary btn-small" style="flex: 1;" onclick="viewTailorProfile('${t.id}')">View Studio Profile</button>
          <button class="btn btn-primary btn-small" style="flex: 1;" onclick="bookTailorDirect('${t.id}')">Book Artisan</button>
        </div>
      </div>
    </div>
  `).join('');
}

function filterTailorsList() {
  const searchInput = document.getElementById('tailor-search-input');
  const query = searchInput ? searchInput.value.toLowerCase().trim() : '';

  const specFilter = document.getElementById('tailor-filter-specialization');
  const spec = specFilter ? specFilter.value : 'All';

  const sortSelect = document.getElementById('tailor-sort');
  const sortVal = sortSelect ? sortSelect.value : 'rating';

  let filtered = state.tailors.filter(t => {
    const matchesQuery = t.name.toLowerCase().includes(query) || t.specialtyText.toLowerCase().includes(query) || t.location.toLowerCase().includes(query);
    const matchesSpec = spec === 'All' || t.specializations.includes(spec);
    return matchesQuery && matchesSpec;
  });

  if (sortVal === 'rating') {
    filtered.sort((a, b) => b.rating - a.rating);
  } else if (sortVal === 'price-low') {
    filtered.sort((a, b) => a.startingPrice - b.startingPrice);
  } else if (sortVal === 'distance') {
    filtered.sort((a, b) => parseFloat(a.distance) - parseFloat(b.distance));
  }

  renderTailorMarketplace(filtered);
}

window.resetTailorFilters = function() {
  const searchInput = document.getElementById('tailor-search-input');
  if (searchInput) searchInput.value = '';

  const specFilter = document.getElementById('tailor-filter-specialization');
  if (specFilter) specFilter.value = 'All';

  filterTailorsList();
};

function viewTailorProfile(tailorId) {
  const t = state.tailors.find(item => item.id === tailorId);
  if (!t) return;

  state.selectedTailorId = tailorId;
  persistState();

  const nameEl = document.getElementById('profile-tailor-name');
  if (nameEl) nameEl.textContent = t.name;

  const displayEl = document.getElementById('profile-tailor-displayname');
  if (displayEl) displayEl.textContent = t.name;

  const imgEl = document.getElementById('profile-tailor-img');
  if (imgEl) imgEl.src = t.avatar;

  const ratingEl = document.getElementById('profile-tailor-rating');
  if (ratingEl) ratingEl.textContent = `${t.rating}`;

  const expEl = document.getElementById('profile-tailor-exp');
  if (expEl) expEl.textContent = t.experience;

  const priceEl = document.getElementById('profile-tailor-price');
  if (priceEl) priceEl.textContent = `₹${t.startingPrice}`;

  // Portfolio gallery
  const portfolioContainer = document.getElementById('profile-tailor-portfolio');
  if (portfolioContainer && t.portfolio) {
    portfolioContainer.innerHTML = t.portfolio.map(p => `
      <div class="portfolio-item">
        <img src="${p}" alt="Tailor creation portfolio" style="width:100%; height:110px; object-fit:cover; border-radius: 8px;">
      </div>
    `).join('');
  }

  // Services list
  const servicesContainer = document.getElementById('profile-tailor-services');
  if (servicesContainer && t.services) {
    servicesContainer.innerHTML = t.services.map(s => `
      <div class="settings-item">
        <div>
          <h4 class="font-bold" style="font-size: 13.5px;">${s.name}</h4>
          <span class="text-muted" style="font-size: 11.5px;">Estimated Time: ${s.time}</span>
        </div>
        <span class="font-bold" style="color: var(--neon-cyan); font-family: var(--font-tech);">${s.price}</span>
      </div>
    `).join('');
  }

  // Reviews list
  const reviewsContainer = document.getElementById('profile-tailor-reviews');
  if (reviewsContainer) {
    if (t.reviews && t.reviews.length > 0) {
      reviewsContainer.innerHTML = t.reviews.map(r => `
        <div class="settings-item" style="flex-direction: column; align-items: flex-start; gap: 6px;">
          <div style="display: flex; justify-content: space-between; width: 100%;">
            <strong style="font-size: 13px;">${r.user}</strong>
            <span style="color: #FFB703; font-size: 12px;">★ ${r.rating}.0 (${r.date})</span>
          </div>
          <p class="text-muted" style="font-size: 12px; line-height: 1.4;">"${r.comment}"</p>
        </div>
      `).join('');
    } else {
      reviewsContainer.innerHTML = `
        <div class="text-muted" style="font-size: 12px; padding: 10px;">
          No customer reviews submitted yet. Be the first to place an order!
        </div>
      `;
    }
  }

  navigateToRoute('view-tailor-profile');
}

window.bookTailorDirect = function(tailorId) {
  state.selectedTailorId = tailorId;
  persistState();
  initiateTailorBooking();
};

function initiateTailorBooking() {
  state.checkoutStep = 1;
  renderCheckoutView();
  navigateToRoute('view-checkout');
}

function openChatWithTailorCurrent() {
  const tailorId = state.selectedTailorId || 't_001';
  navigateToRoute('view-chat');
  const threadSelect = document.getElementById('chat-thread-select');
  if (threadSelect) {
    threadSelect.value = tailorId;
    loadChatThread(tailorId);
  }
}

// ============================================================
// 10. MEASUREMENTS MANAGEMENT
// ============================================================
function renderMeasurementsForm() {
  const m = state.measurements;
  if (!m) return;

  const setVal = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.value = v;
  };

  setVal('meas-height', m.height);
  setVal('meas-shoulder', m.shoulder);
  setVal('meas-chest', m.chest);
  setVal('meas-waist', m.waist);
  setVal('meas-hip', m.hip);
  setVal('meas-sleeve', m.sleeve);
  setVal('meas-neck', m.neck);
  setVal('meas-arm', m.arm);
  setVal('meas-inseam', m.inseam);
}

function saveUserMeasurements(event) {
  if (event) event.preventDefault();

  const getVal = (id) => parseInt(document.getElementById(id).value) || 0;

  state.measurements = {
    height: getVal('meas-height'),
    shoulder: getVal('meas-shoulder'),
    chest: getVal('meas-chest'),
    waist: getVal('meas-waist'),
    hip: getVal('meas-hip'),
    sleeve: getVal('meas-sleeve'),
    neck: getVal('meas-neck'),
    arm: getVal('meas-arm'),
    inseam: getVal('meas-inseam'),
    dressLength: 110
  };

  persistState();
  showToast('Biometric measurements saved and synchronized with your tailoring profile!');
}

// ============================================================
// 11. STEPPED CHECKOUT & ORDER CREATION
// ============================================================
function renderCheckoutView() {
  setCheckoutStep(state.checkoutStep || 1);

  // Step 1: Design Summary
  const designSummary = document.getElementById('checkout-design-summary');
  const d = state.activeDesign || state.designs[0];
  if (designSummary && d) {
    designSummary.innerHTML = `
      <div style="display: flex; gap: 14px; align-items: center;">
        <img src="${d.img}" style="width: 70px; height: 70px; border-radius: 8px; object-fit: cover;" alt="${d.title}">
        <div>
          <h4 class="font-bold" style="font-size: 15px;">${d.title}</h4>
          <span class="text-muted" style="font-size: 12px;">Category: ${d.category} • Style: ${d.style}</span>
          <div style="color: var(--neon-cyan); font-size: 13px; font-family: var(--font-tech); margin-top: 4px;">
            Fabric: ${d.fabric} | Color: ${d.colorName || getColorName(d.color)}
          </div>
        </div>
      </div>
      <button class="btn btn-secondary btn-small" onclick="navigateToRoute('view-customizer')">Edit Specs</button>
    `;
  }

  // Step 2: Measurements Review
  const measReview = document.getElementById('checkout-measurements-review');
  const m = state.measurements;
  if (measReview && m) {
    measReview.innerHTML = `
      <div class="col-4"><div class="settings-item"><span class="text-muted">Height</span><strong>${m.height} cm</strong></div></div>
      <div class="col-4"><div class="settings-item"><span class="text-muted">Chest/Bust</span><strong>${m.chest} cm</strong></div></div>
      <div class="col-4"><div class="settings-item"><span class="text-muted">Waistline</span><strong>${m.waist} cm</strong></div></div>
      <div class="col-4"><div class="settings-item"><span class="text-muted">Shoulder</span><strong>${m.shoulder} cm</strong></div></div>
      <div class="col-4"><div class="settings-item"><span class="text-muted">Hips</span><strong>${m.hip} cm</strong></div></div>
      <div class="col-4"><div class="settings-item"><span class="text-muted">Sleeve</span><strong>${m.sleeve} cm</strong></div></div>
    `;
  }

  // Step 3: Tailor Summary
  const tailorSummary = document.getElementById('checkout-tailor-summary');
  const t = state.tailors.find(item => item.id === state.selectedTailorId) || state.tailors[0];
  if (tailorSummary && t) {
    tailorSummary.innerHTML = `
      <div style="display: flex; gap: 14px; align-items: center;">
        <img src="${t.avatar}" style="width: 70px; height: 70px; border-radius: 8px; object-fit: cover;" alt="${t.name}">
        <div>
          <h4 class="font-bold" style="font-size: 15px;">${t.name} <span class="verified-badge">Verified</span></h4>
          <span class="text-muted" style="font-size: 12px;">${t.location} • ★ ${t.rating}</span>
          <div style="color: var(--neon-cyan); font-size: 12px; margin-top: 4px;">
            Estimated Delivery: 7–10 Business Days
          </div>
        </div>
      </div>
      <button class="btn btn-secondary btn-small" onclick="navigateToRoute('view-tailors')">Change Tailor</button>
    `;
  }

  // Step 4: Billing Breakdown
  const dPrice = d ? d.price : 2499;
  const tPrice = t ? t.startingPrice : 999;
  const cPrice = 499;
  const sPrice = 100;
  const total = dPrice + tPrice + cPrice + sPrice;

  const setTxt = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = `₹${val.toLocaleString()}`;
  };

  setTxt('bill-design-price', dPrice);
  setTxt('bill-tailoring-price', tPrice);
  setTxt('bill-custom-price', cPrice);
  setTxt('bill-shipping-price', sPrice);
  setTxt('bill-total-price', total);
}

function setCheckoutStep(step) {
  state.checkoutStep = step;
  persistState();

  const progressLine = document.getElementById('checkout-progress-line');
  if (progressLine) {
    const percentages = ['0%', '33%', '66%', '100%'];
    progressLine.style.width = percentages[step - 1] || '0%';
  }

  for (let i = 1; i <= 4; i++) {
    const node = document.getElementById(`node-step-${i}`);
    const pane = document.getElementById(`checkout-pane-${i}`);

    if (pane) {
      pane.style.display = i === step ? 'block' : 'none';
    }
    if (node) {
      if (i < step) {
        node.className = 'checkout-step-node completed';
      } else if (i === step) {
        node.className = 'checkout-step-node active';
      } else {
        node.className = 'checkout-step-node';
      }
    }
  }
}

function submitCustomOrder() {
  const d = state.activeDesign || state.designs[0];
  const t = state.tailors.find(item => item.id === state.selectedTailorId) || state.tailors[0];
  const address = document.getElementById('checkout-address') ? document.getElementById('checkout-address').value : state.user.address;
  const payMethod = document.querySelector('input[name="pay-method"]:checked') ? document.querySelector('input[name="pay-method"]:checked').value : 'UPI';

  const orderNum = 'FA-' + Math.floor(10000 + Math.random() * 90000);
  const dPrice = d ? d.price : 2499;
  const tPrice = t ? t.startingPrice : 999;
  const total = dPrice + tPrice + 499 + 100;

  const newOrder = {
    id: orderNum,
    customerName: state.user.name,
    customerPhone: state.user.phone,
    customerEmail: state.user.email,
    tailorId: t.id,
    tailorName: t.name,
    designName: d.title,
    designImg: d.img,
    amount: total,
    breakdown: { design: dPrice, tailoring: tPrice, custom: 499, delivery: 100 },
    status: 'Placed',
    deliveryDate: '12 September 2026',
    orderDate: 'Today',
    address: address,
    paymentMethod: payMethod,
    specs: {
      fabric: d.fabric,
      color: d.colorName || getColorName(d.color),
      sleeves: d.sleeves || 'Full Sleeves',
      neck: d.neck || 'Round Neck',
      embellishment: d.embellishment || 'None',
      dimensions: `Height: ${state.measurements.height}cm | Chest: ${state.measurements.chest}cm | Waist: ${state.measurements.waist}cm`
    }
  };

  state.orders.unshift(newOrder);

  if (!state.chatThreads[t.id]) {
    state.chatThreads[t.id] = [];
  }
  state.chatThreads[t.id].push({
    sender: 'tailor',
    text: `Greetings ${state.user.name.split(' ')[0]}! Order #${orderNum} has been received. We will review your measurements and start cutting shortly.`,
    time: 'Just now',
    attachment: null
  });

  state.notifications.unshift({
    id: 'notif_' + Date.now(),
    category: 'Order Placed',
    title: `Order #${orderNum} successfully placed with ${t.name}!`,
    time: 'Just now',
    read: false
  });

  persistState();
  showToast(`Order #${orderNum} successfully confirmed! Redirecting to tracking...`);
  
  setTimeout(() => {
    navigateToRoute('view-tracking');
    loadTrackingForOrder(orderNum);
  }, 1000);
}

// ============================================================
// 12. ORDER TRACKING TIMELINE
// ============================================================
function renderTrackingView() {
  const select = document.getElementById('tracking-order-select');
  if (!select) return;

  const userOrders = state.orders.filter(o => o.customerEmail === state.user.email || o.customerName === state.user.name);
  const activeOrders = userOrders.length > 0 ? userOrders : state.orders;

  select.innerHTML = activeOrders.map(o => `
    <option value="${o.id}">Order #${o.id} - ${o.designName} (${o.status})</option>
  `).join('');

  if (activeOrders.length > 0) {
    loadTrackingForOrder(activeOrders[0].id);
  }
}

function loadTrackingForOrder(orderId) {
  const order = state.orders.find(o => o.id === orderId);
  if (!order) return;

  const idEl = document.getElementById('track-order-id');
  if (idEl) idEl.textContent = `Order Reference: #${order.id}`;

  const tailorEl = document.getElementById('track-tailor-name');
  if (tailorEl) tailorEl.textContent = order.tailorName;

  const dateEl = document.getElementById('track-delivery-date');
  if (dateEl) dateEl.textContent = order.deliveryDate;

  // Render Specifications
  const specsList = document.getElementById('track-specs-list');
  if (specsList && order.specs) {
    specsList.innerHTML = `
      <div class="settings-item"><span class="text-muted">Garment</span><strong>${order.designName}</strong></div>
      <div class="settings-item"><span class="text-muted">Fabric</span><strong>${order.specs.fabric}</strong></div>
      <div class="settings-item"><span class="text-muted">Hue Tone</span><strong>${order.specs.color}</strong></div>
      <div class="settings-item"><span class="text-muted">Cut Details</span><strong>${order.specs.sleeves}, ${order.specs.neck}</strong></div>
      <div class="settings-item"><span class="text-muted">Payment</span><strong>${order.paymentMethod} (₹${order.amount.toLocaleString()})</strong></div>
    `;
  }

  // Render Timeline Nodes
  const timelineContainer = document.getElementById('track-timeline');
  if (!timelineContainer) return;

  const allStages = [
    { key: 'Placed', label: 'Order Placed', desc: 'Customer requirements submitted through FashionAI.' },
    { key: 'Accepted', label: 'Tailor Accepted', desc: 'Master artisan reviewed specifications & accepted.' },
    { key: 'Measurements Confirmed', label: 'Measurements Confirmed', desc: 'Biometric fitting dimensions validated.' },
    { key: 'Cutting', label: 'Cutting Fabric', desc: 'Satin & lining patterns drafted to silhouette.' },
    { key: 'Stitching', label: 'Sewing & Assembling', desc: 'Boutique tailor stitching seams and collars.' },
    { key: 'Quality Check', label: 'Quality Assurance', desc: 'Fit and stitch strength inspected by guild.' },
    { key: 'Ready', label: 'Ready for Dispatch', desc: 'Garment steamed, packaged, and prepared.' },
    { key: 'Delivered', label: 'Delivered', desc: 'Safely delivered to customer doorstep.' }
  ];

  const currentIdx = allStages.findIndex(s => s.key.toLowerCase() === order.status.toLowerCase());
  const activeIdx = currentIdx !== -1 ? currentIdx : 3;

  timelineContainer.innerHTML = allStages.map((stage, i) => {
    let nodeClass = '';
    let markerHtml = `${i + 1}`;

    if (i < activeIdx) {
      nodeClass = 'completed';
      markerHtml = '✓';
    } else if (i === activeIdx) {
      nodeClass = 'active';
      markerHtml = '●';
    }

    return `
      <div class="timeline-step ${nodeClass}">
        <div class="timeline-marker">${markerHtml}</div>
        <div class="timeline-content">
          <h4>${stage.label}</h4>
          <p>${stage.desc}</p>
        </div>
      </div>
    `;
  }).join('');
}

function openChatFromTracking() {
  const select = document.getElementById('tracking-order-select');
  const orderId = select ? select.value : null;
  const order = state.orders.find(o => o.id === orderId);

  navigateToRoute('view-chat');
  if (order && order.tailorId) {
    const threadSelect = document.getElementById('chat-thread-select');
    if (threadSelect) {
      threadSelect.value = order.tailorId;
      loadChatThread(order.tailorId);
    }
  }
}

// ============================================================
// 13. REAL-TIME ARTISAN CHATROOM
// ============================================================
function renderChatView() {
  const select = document.getElementById('chat-thread-select');
  if (!select) return;

  select.innerHTML = state.tailors.map(t => `
    <option value="${t.id}">${t.name} (${t.location.split(',')[0]})</option>
  `).join('');

  const currentTailorId = state.selectedTailorId || state.tailors[0].id;
  select.value = currentTailorId;
  loadChatThread(currentTailorId);
}

function loadChatThread(tailorId) {
  state.selectedTailorId = tailorId;
  const messagesArea = document.getElementById('chat-messages-container');
  if (!messagesArea) return;

  const messages = state.chatThreads[tailorId] || [];
  
  if (messages.length === 0) {
    messagesArea.innerHTML = `
      <div class="empty-state" style="padding: 40px 10px;">
        <p class="text-muted" style="font-size: 13px;">No prior messages in this conversation. Start communicating with the boutique artisan!</p>
      </div>
    `;
    return;
  }

  messagesArea.innerHTML = messages.map(msg => `
    <div class="chat-bubble ${msg.sender === 'user' ? 'user' : 'tailor'}">
      <div>${msg.text}</div>
      ${msg.attachment ? `
        <div style="background: rgba(0,245,255,0.06); border: 1px dashed var(--glass-border); padding: 8px 12px; border-radius: 6px; margin-top: 8px; font-size: 11.5px;">
          📎 ${msg.attachment.label}
        </div>
      ` : ''}
      <div class="chat-time">${msg.time}</div>
    </div>
  `).join('');

  messagesArea.scrollTop = messagesArea.scrollHeight;
}

function handleSendChatMessage(event) {
  if (event) event.preventDefault();

  const input = document.getElementById('chat-input-message');
  const text = input ? input.value.trim() : '';
  if (!text) return;

  const tailorId = state.selectedTailorId || state.tailors[0].id;
  if (!state.chatThreads[tailorId]) state.chatThreads[tailorId] = [];

  state.chatThreads[tailorId].push({
    sender: 'user',
    text: text,
    time: 'Just now',
    attachment: null
  });

  input.value = '';
  loadChatThread(tailorId);
  persistState();

  setTimeout(() => {
    const responses = [
      'Understood! We have noted this specification into your order cutting card.',
      'Thank you for confirming! Our master cutter is currently drafting the pattern.',
      'Received! We will ensure the stitch tension and lining match your requirements.',
      'Certainly. We will send you an updated fitting preview once stitching is ready.'
    ];
    const randomReply = responses[Math.floor(Math.random() * responses.length)];

    state.chatThreads[tailorId].push({
      sender: 'tailor',
      text: randomReply,
      time: 'Just now',
      attachment: null
    });

    loadChatThread(tailorId);
    persistState();
  }, 1200);
}

function shareSpecsInChat(type) {
  const tailorId = state.selectedTailorId || state.tailors[0].id;
  if (!state.chatThreads[tailorId]) state.chatThreads[tailorId] = [];

  if (type === 'design') {
    const d = state.activeDesign || state.designs[0];
    state.chatThreads[tailorId].push({
      sender: 'user',
      text: `Sharing active blueprint: "${d.title}" (${d.fabric}, ${d.colorName || getColorName(d.color)})`,
      time: 'Just now',
      attachment: { type: 'design', label: `${d.title} • ₹${d.price}` }
    });
  } else if (type === 'measurements') {
    const m = state.measurements;
    state.chatThreads[tailorId].push({
      sender: 'user',
      text: `Sharing saved dimensions: Height ${m.height}cm, Chest ${m.chest}cm, Waist ${m.waist}cm, Sleeves ${m.sleeve}cm.`,
      time: 'Just now',
      attachment: { type: 'measurements', label: `Biometrics Profile: Chest ${m.chest}cm | Waist ${m.waist}cm` }
    });
  }

  loadChatThread(tailorId);
  persistState();
  showToast('Reference specification shared in chat!');
}

// ============================================================
// 14. NOTIFICATIONS CONSOLE
// ============================================================
function renderNotificationsView() {
  const container = document.getElementById('notifications-list-container');
  if (!container) return;

  const countBadge = document.getElementById('notifications-count');
  const unreadCount = state.notifications.filter(n => !n.read).length;
  if (countBadge) countBadge.textContent = `${unreadCount}`;

  if (state.notifications.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <h3 class="empty-state-title">No New Notifications</h3>
        <p class="empty-state-desc">You are all caught up with your fashion orders and designs.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = state.notifications.map(n => `
    <div class="settings-item" style="padding: 16px 20px; border-left: 3px solid ${n.read ? 'transparent' : 'var(--neon-cyan)'};">
      <div>
        <div style="display: flex; gap: 8px; align-items: center;">
          <span class="cat-pill active" style="font-size: 10px; padding: 2px 8px;">${n.category}</span>
          <span class="text-muted" style="font-size: 11px;">${n.time}</span>
        </div>
        <h4 class="font-bold mt-2" style="font-size: 13.5px; margin-top: 6px;">${n.title}</h4>
      </div>
      <button class="btn btn-secondary btn-small" onclick="dismissNotification('${n.id}')">Dismiss</button>
    </div>
  `).join('');
}

window.dismissNotification = function(notifId) {
  state.notifications = state.notifications.filter(n => n.id !== notifId);
  persistState();
  renderNotificationsView();
};

function clearAllNotifications() {
  state.notifications = [];
  persistState();
  renderNotificationsView();
  showToast('All notifications cleared.');
}

// ============================================================
// 15. SAVED FASHION LIBRARY
// ============================================================
function renderLibraryView(subTab = 'saved') {
  const container = document.getElementById('library-grid');
  if (!container) return;

  let items = [];
  if (subTab === 'saved') {
    items = state.designs.filter(d => d.saved);
  } else if (subTab === 'ai') {
    items = state.designs.filter(d => d.id.includes('des_gen') || d.id.includes('des_cust') || d.id.includes('001') || d.id.includes('007'));
  } else if (subTab === 'purchased') {
    const purchasedNames = state.orders.map(o => o.designName);
    items = state.designs.filter(d => purchasedNames.includes(d.title));
  }

  if (items.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="grid-column: span 12;">
        <h3 class="empty-state-title">No Creations in this Tab</h3>
        <p class="empty-state-desc">Explore the trending feed or AI Creative Studio to generate your first custom fashion piece.</p>
        <button class="btn btn-primary btn-small" onclick="navigateToRoute('view-ai-designer')">Start Designing</button>
      </div>
    `;
    return;
  }

  container.innerHTML = items.map(design => `
    <div class="trending-card">
      <div class="trending-img-box" onclick="previewDesignResult('${design.id}')">
        <img src="${design.img}" alt="${design.title}">
        <span class="trending-tag">${design.style.toUpperCase()}</span>
      </div>
      <div class="trending-info">
        <h3 class="trending-title" onclick="previewDesignResult('${design.id}')">${design.title}</h3>
        <div class="trending-sub">
          <span>${design.fabric} • ${design.category}</span>
          <span style="color: var(--neon-cyan); font-family: var(--font-tech); font-weight: bold;">₹${design.price.toLocaleString()}</span>
        </div>
        <div class="form-row mt-3" style="margin-top: 12px;">
          <button class="btn btn-secondary btn-small" style="flex: 1;" onclick="previewDesignResult('${design.id}')">Specs</button>
          <button class="btn btn-primary btn-small" style="flex: 1;" onclick="previewDesignResult('${design.id}')">Order</button>
        </div>
      </div>
    </div>
  `).join('');
}

function toggleLibrarySubTab(tab) {
  document.getElementById('tab-library-saved').classList.remove('active');
  document.getElementById('tab-library-ai').classList.remove('active');
  document.getElementById('tab-library-purchased').classList.remove('active');

  const activePill = document.getElementById(`tab-library-${tab}`);
  if (activePill) activePill.classList.add('active');

  renderLibraryView(tab);
}

// ============================================================
// 16. TAILOR PORTAL CONTROLLER
// ============================================================
function switchTailorSubTab(tabId) {
  document.querySelectorAll('.tailor-sub-view').forEach(view => view.style.display = 'none');
  
  const targetView = document.getElementById(`${tabId}-view`);
  if (targetView) targetView.style.display = 'block';

  document.querySelectorAll('#tailorApp .sidebar-item').forEach(item => item.classList.remove('active'));

  if (tabId === 'tailor-dashboard') {
    renderTailorDashboard();
  } else if (tabId === 'tailor-orders') {
    renderTailorDetailedOrders();
  } else if (tabId === 'tailor-chat') {
    renderTailorChatView();
  }
}

function renderTailorDashboard() {
  const currentTailor = state.tailors.find(t => t.id === state.selectedTailorId) || state.tailors[0];

  const header = document.getElementById('tailor-portal-header');
  if (header) header.textContent = `${currentTailor.name} Dashboard`;

  const badgeProfile = document.getElementById('tailor-badge-profile');
  if (badgeProfile) {
    badgeProfile.innerHTML = `
      <img src="${currentTailor.avatar}" class="user-avatar" style="object-fit:cover;" alt="Tailor Avatar">
      <div class="user-details">
        <span class="name">${currentTailor.name}</span>
        <span class="role">${currentTailor.location.split(',')[0]}</span>
      </div>
    `;
  }

  // KPIs
  const tailorOrders = state.orders.filter(o => o.tailorId === currentTailor.id);
  const activeCount = tailorOrders.filter(o => o.status !== 'Delivered' && o.status !== 'Cancelled').length;
  const completedCount = tailorOrders.filter(o => o.status === 'Delivered').length;
  const totalEarnings = tailorOrders.reduce((sum, o) => sum + (o.breakdown.tailoring || 999), currentTailor.earnings || 25000);

  const setKpi = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setKpi('tailor-kpi-earnings', `₹${totalEarnings.toLocaleString()}`);
  setKpi('tailor-kpi-active', activeCount);
  setKpi('tailor-kpi-completed', completedCount);

  // Orders Table
  const tbody = document.getElementById('tailor-orders-list-tbody');
  if (tbody) {
    tbody.innerHTML = tailorOrders.map(o => `
      <tr>
        <td><strong>#${o.id}</strong><br><span class="text-muted" style="font-size:11px;">${o.designName}</span></td>
        <td>${o.customerName}<br><span class="text-muted" style="font-size:11px;">${o.customerPhone}</span></td>
        <td style="color: var(--neon-cyan); font-family: var(--font-tech);">₹${o.amount.toLocaleString()}</td>
        <td>
          <span class="status-indicator" style="background: rgba(0,245,255,0.08); color: var(--neon-cyan); border: 1px solid var(--glass-border);">
            ● ${o.status}
          </span>
        </td>
        <td>
          <button class="btn btn-primary btn-small" onclick="tailorAdvanceOrderStatus('${o.id}')">Advance Status →</button>
        </td>
      </tr>
    `).join('');
  }
}

function renderTailorDetailedOrders() {
  const currentTailor = state.tailors.find(t => t.id === state.selectedTailorId) || state.tailors[0];
  const container = document.getElementById('tailor-detailed-orders-list');
  if (!container) return;

  const orders = state.orders.filter(o => o.tailorId === currentTailor.id);
  
  if (orders.length === 0) {
    container.innerHTML = `<div class="empty-state"><p class="text-muted">No active orders assigned to this boutique workshop.</p></div>`;
    return;
  }

  container.innerHTML = orders.map(o => `
    <div class="settings-item" style="flex-direction: column; align-items: flex-start; gap: 14px; margin-bottom: 16px;">
      <div style="display:flex; justify-content:space-between; width:100%;">
        <div>
          <h3 class="font-bold" style="font-size: 16px;">Order #${o.id} — ${o.designName}</h3>
          <span class="text-muted" style="font-size: 12px;">Customer: ${o.customerName} (${o.customerPhone})</span>
        </div>
        <span class="status-indicator" style="background: rgba(0,245,255,0.08); color: var(--neon-cyan); border: 1px solid var(--glass-border);">
          Active: ${o.status}
        </span>
      </div>

      <div style="background: rgba(255,255,255,0.02); border: 1px solid var(--glass-border); padding: 12px; border-radius: 8px; width: 100%; font-size: 12px; line-height: 1.5;">
        <strong>Cutting Specifications:</strong> Fabric: ${o.specs.fabric} | Color: ${o.specs.color} | Cut: ${o.specs.sleeves}, ${o.specs.neck}<br>
        <strong>Biometrics:</strong> ${o.specs.dimensions}<br>
        <strong>Shipping Address:</strong> ${o.address}
      </div>

      <div style="display:flex; gap: 10px; width:100%; justify-content: flex-end;">
        <button class="btn btn-secondary btn-small" onclick="tailorRejectOrder('${o.id}')">Cancel / Refund</button>
        <button class="btn btn-primary btn-small" onclick="tailorAdvanceOrderStatus('${o.id}')">Advance Stage (Next Step) →</button>
      </div>
    </div>
  `).join('');
}

function tailorAdvanceOrderStatus(orderId) {
  const order = state.orders.find(o => o.id === orderId);
  if (!order) return;

  const flow = ['Placed', 'Accepted', 'Measurements Confirmed', 'Cutting', 'Stitching', 'Quality Check', 'Ready', 'Delivered'];
  const currentIdx = flow.indexOf(order.status);

  if (currentIdx !== -1 && currentIdx < flow.length - 1) {
    order.status = flow[currentIdx + 1];
    
    state.notifications.unshift({
      id: 'notif_' + Date.now(),
      category: 'Order Progress',
      title: `Order #${order.id} status updated to: ${order.status} by tailor.`,
      time: 'Just now',
      read: false
    });

    persistState();
    renderTailorDashboard();
    renderTailorDetailedOrders();
    showToast(`Order #${order.id} status advanced to: ${order.status}!`);
  } else {
    showToast(`Order #${order.id} is already in final delivered stage.`);
  }
}

function tailorRejectOrder(orderId) {
  const order = state.orders.find(o => o.id === orderId);
  if (!order) return;

  order.status = 'Cancelled';
  persistState();
  renderTailorDashboard();
  renderTailorDetailedOrders();
  showToast(`Order #${order.id} cancelled.`);
}

function toggleTailorAvailabilityState(val) {
  const currentTailor = state.tailors.find(t => t.id === state.selectedTailorId) || state.tailors[0];
  currentTailor.available = (val === 'true');
  persistState();
  showToast(`Shop availability set to: ${currentTailor.available ? 'Active (Accepting Orders)' : 'Busy (Not Accepting)'}`);
}

function renderTailorChatView() {
  const select = document.getElementById('tailor-chat-thread-select');
  if (!select) return;

  const currentTailor = state.tailors.find(t => t.id === state.selectedTailorId) || state.tailors[0];
  
  select.innerHTML = `
    <option value="${currentTailor.id}">Direct Thread with ${state.user.name}</option>
  `;

  loadTailorChatThread(currentTailor.id);
}

function loadTailorChatThread(tailorId) {
  const container = document.getElementById('tailor-chat-messages');
  if (!container) return;

  const messages = state.chatThreads[tailorId] || [];
  container.innerHTML = messages.map(msg => `
    <div class="chat-bubble ${msg.sender === 'tailor' ? 'user' : 'tailor'}" style="${msg.sender === 'tailor' ? 'align-self: flex-end;' : 'align-self: flex-start;'}">
      <div>${msg.text}</div>
      <div class="chat-time">${msg.time} (${msg.sender === 'tailor' ? 'You' : 'Customer'})</div>
    </div>
  `).join('');

  container.scrollTop = container.scrollHeight;
}

function handleSendTailorChatMessage(event) {
  if (event) event.preventDefault();

  const input = document.getElementById('tailor-chat-input');
  const text = input ? input.value.trim() : '';
  if (!text) return;

  const currentTailor = state.tailors.find(t => t.id === state.selectedTailorId) || state.tailors[0];
  if (!state.chatThreads[currentTailor.id]) state.chatThreads[currentTailor.id] = [];

  state.chatThreads[currentTailor.id].push({
    sender: 'tailor',
    text: text,
    time: 'Just now',
    attachment: null
  });

  input.value = '';
  loadTailorChatThread(currentTailor.id);
  persistState();
  showToast('Reply message sent to customer.');
}

// ============================================================
// 17. ADMIN OPERATIONS & ANALYTICS CONTROLLER
// ============================================================
function switchAdminTab(tabId) {
  document.querySelectorAll('.admin-sub-view').forEach(view => view.style.display = 'none');
  
  const target = document.getElementById(`${tabId}-view`);
  if (target) target.style.display = 'block';

  document.querySelectorAll('#adminApp .sidebar-item').forEach(item => item.classList.remove('active'));
  
  if (tabId === 'admin-dashboard') {
    renderAdminDashboard();
  } else if (tabId === 'admin-users') {
    renderAdminUsersTable();
  } else if (tabId === 'admin-tailors') {
    renderAdminTailorsTable();
  } else if (tabId === 'admin-designs') {
    renderAdminDesignsTable();
  } else if (tabId === 'admin-orders') {
    renderAdminOrdersTable();
  }
}

function renderAdminDashboard() {
  const setKpi = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setKpi('admin-kpi-users', '12,458');
  setKpi('admin-kpi-tailors', `${state.tailors.length}`);
  setKpi('admin-kpi-orders', `${state.orders.length + 2837}`);
  setKpi('admin-kpi-rev', '₹18.6L');
}

function renderAdminUsersTable(items = state.adminUsers) {
  const tbody = document.getElementById('admin-users-list-tbody');
  if (!tbody) return;

  tbody.innerHTML = items.map(u => `
    <tr>
      <td><code>#${u.id}</code></td>
      <td><strong>${u.name}</strong></td>
      <td>${u.email}</td>
      <td>${u.phone}</td>
      <td>
        <span class="status-indicator" style="background: ${u.status === 'Active' ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)'}; color: ${u.status === 'Active' ? 'var(--success)' : 'var(--danger)'};">
          ${u.status}
        </span>
      </td>
      <td>
        <button class="btn btn-secondary btn-small" onclick="adminToggleBlockUser('${u.id}')">
          ${u.status === 'Active' ? 'Block' : 'Unblock'}
        </button>
      </td>
    </tr>
  `).join('');
}

function filterAdminUsersTable() {
  const query = document.getElementById('admin-user-search').value.toLowerCase().trim();
  const filtered = state.adminUsers.filter(u => u.name.toLowerCase().includes(query) || u.email.toLowerCase().includes(query) || u.phone.includes(query));
  renderAdminUsersTable(filtered);
}

function adminToggleBlockUser(userId) {
  const user = state.adminUsers.find(u => u.id === userId);
  if (!user) return;

  user.status = user.status === 'Active' ? 'Blocked' : 'Active';
  persistState();
  renderAdminUsersTable();
  showToast(`User ${user.name} status updated to: ${user.status}.`);
}

function renderAdminTailorsTable() {
  const tbody = document.getElementById('admin-tailors-list-tbody');
  if (!tbody) return;

  tbody.innerHTML = state.tailors.map(t => `
    <tr>
      <td>
        <div style="display:flex; gap:10px; align-items:center;">
          <img src="${t.avatar}" style="width:34px; height:34px; border-radius:6px; object-fit:cover;" alt="${t.name}">
          <div><strong>${t.name}</strong><br><span class="text-muted" style="font-size:11px;">${t.location}</span></div>
        </div>
      </td>
      <td>${t.specialtyText}</td>
      <td style="color:var(--neon-cyan); font-family:var(--font-tech);">₹${t.startingPrice}</td>
      <td style="color:#FFB703;">★ ${t.rating}</td>
      <td>
        <span class="verified-badge">${t.verified ? 'Verified' : 'Unverified'}</span>
      </td>
      <td>
        <div style="display:flex; gap:6px;">
          <button class="btn btn-secondary btn-small" onclick="adminVerifyTailor('${t.id}')">Toggle Verification</button>
          <button class="btn btn-secondary btn-small" onclick="adminToggleTailorStatus('${t.id}')">${t.available ? 'Suspend' : 'Activate'}</button>
        </div>
      </td>
    </tr>
  `).join('');
}

function adminVerifyTailor(tailorId) {
  const t = state.tailors.find(item => item.id === tailorId);
  if (!t) return;

  t.verified = !t.verified;
  persistState();
  renderAdminTailorsTable();
  showToast(`${t.name} verification status updated.`);
}

function adminToggleTailorStatus(tailorId) {
  const t = state.tailors.find(item => item.id === tailorId);
  if (!t) return;

  t.available = !t.available;
  persistState();
  renderAdminTailorsTable();
  showToast(`${t.name} shop status updated.`);
}

function renderAdminDesignsTable() {
  const tbody = document.getElementById('admin-designs-list-tbody');
  if (!tbody) return;

  tbody.innerHTML = state.designs.map(d => `
    <tr>
      <td>
        <div style="display:flex; gap:10px; align-items:center;">
          <img src="${d.img}" style="width:34px; height:34px; border-radius:6px; object-fit:cover;" alt="${d.title}">
          <strong>${d.title}</strong>
        </div>
      </td>
      <td>${d.category}</td>
      <td>${d.fabric}</td>
      <td>${d.colorName || getColorName(d.color)}</td>
      <td><span class="cat-pill active" style="font-size:10px; padding:2px 6px;">AI Synthesized</span></td>
      <td>
        <button class="btn btn-danger btn-small" onclick="adminDeleteDesign('${d.id}')">Remove Blueprint</button>
      </td>
    </tr>
  `).join('');
}

function adminDeleteDesign(designId) {
  state.designs = state.designs.filter(d => d.id !== designId);
  persistState();
  renderAdminDesignsTable();
  showToast('Design removed from system catalogue.');
}

function renderAdminOrdersTable() {
  const tbody = document.getElementById('admin-orders-list-tbody');
  if (!tbody) return;

  tbody.innerHTML = state.orders.map(o => `
    <tr>
      <td><strong>#${o.id}</strong></td>
      <td>${o.customerName}</td>
      <td>${o.tailorName}</td>
      <td style="color:var(--neon-cyan); font-family:var(--font-tech);">₹${o.amount.toLocaleString()}</td>
      <td>
        <select class="form-control" style="padding: 4px 8px; font-size: 11px;" onchange="adminUpdateOrderStatus('${o.id}', this.value)">
          <option value="Placed" ${o.status === 'Placed' ? 'selected' : ''}>Placed</option>
          <option value="Accepted" ${o.status === 'Accepted' ? 'selected' : ''}>Accepted</option>
          <option value="Cutting" ${o.status === 'Cutting' ? 'selected' : ''}>Cutting</option>
          <option value="Stitching" ${o.status === 'Stitching' ? 'selected' : ''}>Stitching</option>
          <option value="Quality Check" ${o.status === 'Quality Check' ? 'selected' : ''}>Quality Check</option>
          <option value="Ready" ${o.status === 'Ready' ? 'selected' : ''}>Ready</option>
          <option value="Delivered" ${o.status === 'Delivered' ? 'selected' : ''}>Delivered</option>
          <option value="Cancelled" ${o.status === 'Cancelled' ? 'selected' : ''}>Cancelled</option>
        </select>
      </td>
      <td>
        <button class="btn btn-secondary btn-small" onclick="alert('Order audit log for #${o.id} is nominal.')">Audit Log</button>
      </td>
    </tr>
  `).join('');
}

function adminUpdateOrderStatus(orderId, newStatus) {
  const order = state.orders.find(o => o.id === orderId);
  if (!order) return;

  order.status = newStatus;
  persistState();
  showToast(`Order #${order.id} status updated to: ${newStatus}.`);
}

// ============================================================
// 18. DEMONSTRATION & SANDBOX UTILITIES
// ============================================================
function resetDatabaseToDefault() {
  localStorage.removeItem('FASHIONAI_STATE_V1');
  state = JSON.parse(JSON.stringify(DEFAULT_STATE));
  persistState();
  renderAllViews();
  showToast('Database reset to fresh startup demonstration seed!');
}

function simulateStitchingProgress() {
  const activeOrders = state.orders.filter(o => o.status !== 'Delivered' && o.status !== 'Cancelled');
  if (activeOrders.length > 0) {
    const order = activeOrders[0];
    tailorAdvanceOrderStatus(order.id);
  } else {
    showToast('All active orders have already completed stitching.');
  }
}

function renderAllViews() {
  renderHomeView();
  renderDesignResultView();
  renderTailorMarketplace();
  renderMeasurementsForm();
  renderCheckoutView();
  renderTrackingView();
  renderChatView();
  renderNotificationsView();
  renderLibraryView('saved');
}

// ============================================================
// 19. REUSABLE TOAST NOTIFIER
// ============================================================
function showToast(message) {
  let toast = document.getElementById('fashionai-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'fashionai-toast';
    toast.style.position = 'fixed';
    toast.style.bottom = '24px';
    toast.style.right = '24px';
    toast.style.background = '#030408';
    toast.style.color = '#F8FAFC';
    toast.style.border = '1px solid var(--neon-cyan)';
    toast.style.boxShadow = '0 0 20px rgba(0,245,255,0.3)';
    toast.style.borderRadius = '8px';
    toast.style.padding = '12px 18px';
    toast.style.fontSize = '12.5px';
    toast.style.fontFamily = 'var(--font-main)';
    toast.style.zIndex = '99999';
    toast.style.transition = 'all 0.3s ease';
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(12px)';
    document.body.appendChild(toast);
  }

  toast.textContent = message;
  toast.style.opacity = '1';
  toast.style.transform = 'translateY(0)';

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(12px)';
  }, 3200);
}

// ============================================================
// 20. STUDIO THEME ENGINE (Cyberpunk / Paris / Titanium)
// ============================================================
const THEMES = {
  'white-luxury': {
    '--neon-cyan': '#008B9B',
    '--cyan-dim': '#0284C7',
    '--bg-dark': '#F1F5F9',
    '--bg-app': '#F8FAFC',
    '--text-main': '#0F172A',
    '--text-muted': '#475569',
    '--glass-border': 'rgba(0, 166, 186, 0.22)',
    lightingPreset: 'commercial'
  },
  cyberpunk: {
    '--neon-cyan': '#00F5FF',
    '--cyan-dim': '#00A6BA',
    '--bg-dark': '#030408',
    '--bg-app': '#080A12',
    '--text-main': '#F8FAFC',
    '--text-muted': '#94A3B8',
    '--glass-border': 'rgba(0,245,255,0.12)',
    lightingPreset: 'cyberpunk'
  },
  paris: {
    '--neon-cyan': '#C9A84C',
    '--cyan-dim': '#A0823A',
    '--bg-dark': '#0F0B07',
    '--bg-app': '#1A1308',
    '--text-main': '#F5F0E8',
    '--text-muted': '#B8A88A',
    '--glass-border': 'rgba(201,168,76,0.15)',
    lightingPreset: 'parisGold'
  },
  titanium: {
    '--neon-cyan': '#B0B8C8',
    '--cyan-dim': '#8A9AAA',
    '--bg-dark': '#07090D',
    '--bg-app': '#0C0F16',
    '--text-main': '#E2E8F0',
    '--text-muted': '#64748B',
    '--glass-border': 'rgba(176,184,200,0.10)',
    lightingPreset: 'titanium'
  }
};

export function setStudioTheme(themeName) {
  const name = themeName || 'white-luxury';
  if (!THEMES[name]) return;
  state.theme = name;
  persistState();
  
  const theme = THEMES[name];
  const root = document.documentElement;
  const body = document.body;

  Object.entries(theme).forEach(([prop, val]) => {
    if (prop !== 'lightingPreset') root.style.setProperty(prop, val);
  });

  body.setAttribute('data-theme', name);
  if (name === 'white-luxury') {
    body.classList.add('theme-white-luxury');
  } else {
    body.classList.remove('theme-white-luxury');
  }

  // Update theme button active states
  const btnWhite = document.getElementById('theme-btn-white');
  const btnCyber = document.getElementById('theme-btn-cyberpunk');
  const btnParis = document.getElementById('theme-btn-paris');
  if (btnWhite) btnWhite.classList.toggle('active', name === 'white-luxury');
  if (btnCyber) btnCyber.classList.toggle('active', name === 'cyberpunk');
  if (btnParis) btnParis.classList.toggle('active', name === 'paris');

  // Update 3D lighting if customizer is open
  try {
    setLightingPreset(theme.lightingPreset);
  } catch (e) {}

  const label = name === 'white-luxury' ? '✧ Ultra-Rich White Luxury' :
                name === 'paris' ? '✧ Parisian Gold' :
                name === 'titanium' ? '⬡ Titanium Studio' : '✦ Cyberpunk Dark';
  showToast(`✨ Template theme updated to ${label} format!`);
}

export function applyStudioTheme(themeName) {
  setStudioTheme(themeName || 'white-luxury');
}

// ============================================================
// 21. WEB AUDIO SPATIAL FX ENGINE
// ============================================================
let audioCtx = null;
let ambientOscillators = [];
let audioEnabled = true;

function toggleWebAudioEffects() {
  audioEnabled = !audioEnabled;

  const iconOn = document.getElementById('audio-icon-on');
  const iconOff = document.getElementById('audio-icon-off');

  if (!audioEnabled) {
    // Stop all oscillators
    ambientOscillators.forEach(osc => { try { osc.stop(); } catch(e){} });
    ambientOscillators = [];
    if (audioCtx) { audioCtx.close(); audioCtx = null; }
    if (iconOn) iconOn.style.display = 'none';
    if (iconOff) iconOff.style.display = '';
    showToast('🔇 Spatial audio FX disabled.');
    return;
  }

  // Enable ambient drone synthesis
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.04;
    masterGain.connect(audioCtx.destination);

    const freqs = [40, 60, 80.2, 120.6];
    freqs.forEach(freq => {
      const osc = audioCtx.createOscillator();
      const oscGain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      // Subtle frequency modulation for sci-fi drone
      osc.frequency.linearRampToValueAtTime(freq * 1.005, audioCtx.currentTime + 3);
      osc.frequency.linearRampToValueAtTime(freq, audioCtx.currentTime + 6);
      oscGain.gain.value = 0.3;
      osc.connect(oscGain);
      oscGain.connect(masterGain);
      osc.start();
      ambientOscillators.push(osc);
    });

    if (iconOn) iconOn.style.display = '';
    if (iconOff) iconOff.style.display = 'none';
    showToast('🔊 Spatial ambient audio FX activated.');
  } catch (e) {
    showToast('Audio engine not available in this environment.');
    audioEnabled = false;
  }
}

// UI interaction click sound
function playClickTone() {
  if (!audioEnabled || !audioCtx) return;
  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.frequency.value = 880;
    osc.type = 'sine';
    gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.12);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.12);
  } catch(e) {}
}

// ============================================================
// 22. TECH-PACK BLUEPRINT MODAL
// ============================================================
function openTechPackModal() {
  const modal = document.getElementById('techpack-modal');
  if (!modal) return;

  const d = state.activeDesign || state.designs[0];
  const t = state.tailors.find(item => item.id === state.selectedTailorId) || state.tailors[0];

  // Update header info
  const titleEl = document.getElementById('tp-garment-title');
  if (titleEl) titleEl.textContent = d.title;

  const tailorEl = document.getElementById('tp-tailor-target');
  if (tailorEl) tailorEl.textContent = `Assigned Artisan: ${t.name}`;

  const docRef = document.getElementById('tp-doc-ref');
  if (docRef) docRef.textContent = `DOC-REF: #FA-TP-${Math.floor(9000 + Math.random() * 999)}`;

  // Populate BOM table
  const tbody = document.getElementById('tp-bom-tbody');
  const bomData = [
    { component: 'Primary Shell', material: `${d.fabric} (${d.colorName || getColorName(d.color)})`, consumption: '3.2 m', spec: `${d.pattern || 'Plain'} Finish` },
    { component: 'Lining Layer', material: 'Breathable Pure Silk Lining', consumption: '2.8 m', spec: 'Soft Touch Grade A' },
    { component: 'Interlining', material: 'Woven Fusible Pellon', consumption: '0.9 m', spec: '80g/m² Density' },
    { component: 'Zipper / Fastening', material: 'YKK #3 Concealed Coil', consumption: '1 Unit', spec: `${d.sleeves || 'Full'} Closure` },
    { component: 'Embellishment Thread', material: 'Madeira Polyneon #40', consumption: '120 m spool', spec: `${d.embellishment || 'None'}` },
    { component: 'Buttons / Hooks', material: 'Resin Pearl / Brass Hook', consumption: '8 pcs', spec: 'Luxury Finish' }
  ];

  if (tbody) {
    tbody.innerHTML = bomData.map(row => `
      <tr>
        <td>${row.component}</td>
        <td>${row.material}</td>
        <td style="color:var(--neon-cyan); font-family: var(--font-tech);">${row.consumption}</td>
        <td>${row.spec}</td>
      </tr>
    `).join('');
  }

  // Populate measurements callout grid
  const measGrid = document.getElementById('tp-measurements-grid');
  const m = state.measurements;
  if (measGrid && m) {
    const fields = [
      { label: 'Height', val: `${m.height} cm` },
      { label: 'Shoulder', val: `${m.shoulder} cm` },
      { label: 'Chest/Bust', val: `${m.chest} cm` },
      { label: 'Waist', val: `${m.waist} cm` },
      { label: 'Hip', val: `${m.hip} cm` },
      { label: 'Sleeve Length', val: `${m.sleeve} cm` },
      { label: 'Neck Circ.', val: `${m.neck} cm` },
      { label: 'Arm Length', val: `${m.arm} cm` },
      { label: 'Inseam', val: `${m.inseam} cm` }
    ];
    measGrid.innerHTML = fields.map(f => `
      <div style="background: rgba(0,245,255,0.04); border: 1px solid var(--glass-border); border-radius: 6px; padding: 8px 10px;">
        <div style="font-size:10px; color:var(--text-muted); font-family:var(--font-tech); text-transform:uppercase;">${f.label}</div>
        <div style="font-size:14px; font-weight:700; color:var(--neon-cyan); font-family:var(--font-tech);">${f.val}</div>
      </div>
    `).join('');
  }

  // Draw CAD schematic on canvas
  drawTechPackCAD(d);

  modal.style.display = 'flex';
  modal.style.opacity = '0';
  setTimeout(() => { modal.style.opacity = '1'; modal.style.transition = 'opacity 0.3s ease'; }, 10);
}

function closeTechPackModal() {
  const modal = document.getElementById('techpack-modal');
  if (!modal) return;
  modal.style.opacity = '0';
  setTimeout(() => { modal.style.display = 'none'; }, 300);
}

function printTechPack() {
  showToast('🖨️ Sending Haute Couture Tech-Pack blueprint to print queue...');
  setTimeout(() => { window.print(); }, 400);
}

function drawTechPackCAD(design) {
  const canvas = document.getElementById('techpack-cad-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  ctx.clearRect(0, 0, W, H);

  // Background
  ctx.fillStyle = '#050a14';
  ctx.fillRect(0, 0, W, H);

  // Grid lines
  ctx.strokeStyle = 'rgba(0,245,255,0.06)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 20) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  for (let y = 0; y <= H; y += 20) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }

  // Garment silhouette (simplified front flat sketch)
  const cx = W / 2;
  const accentColor = getComputedStyle(document.documentElement).getPropertyValue('--neon-cyan').trim() || '#00F5FF';

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 1.5;

  // Draw torso silhouette
  ctx.beginPath();
  ctx.moveTo(cx - 55, 40);  // left shoulder
  ctx.lineTo(cx + 55, 40);  // right shoulder
  ctx.lineTo(cx + 65, 80);  // right chest
  ctx.lineTo(cx + 45, 180); // right waist
  ctx.lineTo(cx + 60, 290); // right hip
  ctx.lineTo(cx + 50, H - 20); // right hem
  ctx.lineTo(cx - 50, H - 20); // left hem
  ctx.lineTo(cx - 60, 290); // left hip
  ctx.lineTo(cx - 45, 180); // left waist
  ctx.lineTo(cx - 65, 80);  // left chest
  ctx.closePath();
  ctx.stroke();

  // Neckline
  ctx.beginPath();
  ctx.arc(cx, 44, 18, 0, Math.PI);
  ctx.strokeStyle = accentColor;
  ctx.stroke();

  // Center seam
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = 'rgba(0,245,255,0.4)';
  ctx.beginPath();
  ctx.moveTo(cx, 60);
  ctx.lineTo(cx, H - 20);
  ctx.stroke();
  ctx.setLineDash([]);

  // Waist dart lines
  ctx.strokeStyle = 'rgba(0,245,255,0.3)';
  ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(cx - 20, 130); ctx.lineTo(cx - 15, 200); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + 20, 130); ctx.lineTo(cx + 15, 200); ctx.stroke();

  // Measurement callout lines
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.setLineDash([2, 3]);
  ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(cx - 80, 80); ctx.lineTo(cx + 80, 80); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - 80, 180); ctx.lineTo(cx + 80, 180); ctx.stroke();
  ctx.setLineDash([]);

  // Labels
  ctx.fillStyle = 'rgba(0,245,255,0.7)';
  ctx.font = '9px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`CHEST: ${state.measurements.chest}cm`, cx, 76);
  ctx.fillText(`WAIST: ${state.measurements.waist}cm`, cx, 176);

  // Design name watermark
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(design.category.toUpperCase(), cx, H / 2 + 30);

  // Dimension arrows on sides
  ctx.strokeStyle = 'rgba(0,245,255,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(15, 40); ctx.lineTo(15, H - 20); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(12, 40); ctx.lineTo(18, 40); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(12, H - 20); ctx.lineTo(18, H - 20); ctx.stroke();

  ctx.fillStyle = 'rgba(0,245,255,0.8)';
  ctx.font = '9px monospace';
  ctx.textAlign = 'center';
  ctx.save();
  ctx.translate(8, H / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(`H: ${state.measurements.height}cm`, 0, 0);
  ctx.restore();
}

// ============================================================
// 23. VOICE SPEECH RECOGNITION (AI DESIGNER)
// ============================================================
let speechRecognition = null;
let isListening = false;

function toggleVoiceSpeechRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const micBtn = document.getElementById('voice-assistant-btn');

  if (!SpeechRecognition) {
    showToast('🎙️ Voice recognition not supported in this browser. Try Chrome.');
    return;
  }

  if (isListening) {
    // Stop listening
    if (speechRecognition) speechRecognition.stop();
    isListening = false;
    if (micBtn) micBtn.classList.remove('listening');
    showToast('🎙️ Voice input stopped.');
    return;
  }

  // Start listening
  speechRecognition = new SpeechRecognition();
  speechRecognition.continuous = false;
  speechRecognition.interimResults = true;
  speechRecognition.lang = 'en-IN';

  if (micBtn) micBtn.classList.add('listening');
  isListening = true;
  showToast('🎙️ Listening... Describe your fashion vision!');

  speechRecognition.onresult = (event) => {
    const transcript = Array.from(event.results)
      .map(result => result[0].transcript)
      .join('');

    const promptInput = document.getElementById('ai-prompt');
    if (promptInput) promptInput.value = transcript;
  };

  speechRecognition.onend = () => {
    isListening = false;
    if (micBtn) micBtn.classList.remove('listening');
    showToast('🎙️ Voice captured! Refine or synthesize your design.');
  };

  speechRecognition.onerror = (event) => {
    isListening = false;
    if (micBtn) micBtn.classList.remove('listening');
    showToast(`Voice error: ${event.error}. Try again.`);
  };

  speechRecognition.start();
}

// ============================================================
// 24. AI INSPIRATION & PROMPT ENHANCER
// ============================================================
const SURPRISE_PROMPTS = [
  'A midnight luxury gown with holographic silver threads and plunging neckline for a black-tie gala',
  'Cyberpunk-inspired silk kurta with neon cyan geometric embroidery and structured mandarin collar',
  'Romantic Parisian robe with ivory lace bodice, draped chiffon skirt, and pearl embellishments',
  'Avant-garde titanium-grey blazer with asymmetric lapels and metallic textured fabric for editorial',
  'Royal emerald silk lehenga with antique gold zardosi work and mirror embroidery for a destination wedding',
  'Futuristic all-black satin jumpsuit with luminescent seam piping and tailored cufflinks',
  'Blush pink ombre bridal lehenga with rose gold sequins and hand-stitched floral trails',
  'Deep indigo raw-silk sherwani with Kashmiri chikankari embroidery and maharaja brooch detailing',
  'Ocean-inspired draped saree in teal gradient with waterfall pleats and crystal border trim',
  'Minimalist structured linen suit in warm terracotta tones with hidden magnetic closures'
];

function applySurpriseAiPrompt() {
  const randomPrompt = SURPRISE_PROMPTS[Math.floor(Math.random() * SURPRISE_PROMPTS.length)];
  const promptInput = document.getElementById('ai-prompt');
  if (promptInput) {
    promptInput.value = '';
    let charIdx = 0;
    const typingInterval = setInterval(() => {
      if (charIdx < randomPrompt.length) {
        promptInput.value += randomPrompt[charIdx];
        charIdx++;
      } else {
        clearInterval(typingInterval);
        showToast('✨ AI inspiration loaded! Hit Synthesize to generate.');
      }
    }, 18);
  }
}

function enhancePromptWithAI() {
  const promptInput = document.getElementById('ai-prompt');
  if (!promptInput || !promptInput.value.trim()) {
    showToast('⚡ Enter a base prompt first, then enhance it with AI.');
    return;
  }

  const base = promptInput.value.trim();
  const enhancements = [
    'with luxurious drape and hand-embroidered golden accents',
    'featuring avant-garde silhouette, bias-cut construction, and textural contrast',
    'with bespoke tailor-fitted structure, premium French seams, and couture finishing',
    'showcasing intricate zardosi threadwork, silk lining, and a fitted princess cut',
    'with deep jewel-tone satin, organza overlay, and a statement train'
  ];
  const randomEnh = enhancements[Math.floor(Math.random() * enhancements.length)];
  const enhanced = `${base} ${randomEnh}`;

  promptInput.value = '';
  let charIdx = 0;
  const typingInterval = setInterval(() => {
    if (charIdx < enhanced.length) {
      promptInput.value += enhanced[charIdx];
      charIdx++;
    } else {
      clearInterval(typingInterval);
      showToast('✨ Prompt enhanced with neural fashion intelligence!');
    }
  }, 14);
}

// ============================================================
// 25. SYNC MEASUREMENTS WITH 3D MORPHING
// ============================================================
function syncMeasurementsWithMorphing() {
  try {
    buildMorphingAvatar(state.measurements);
    showToast('🧍 3D avatar morphed to your biometric profile!');
  } catch (e) {
    showToast('Sync applied. Navigate to Custom Studio to see the 3D update.');
  }
}

// ============================================================
// 26. FIT HEATMAP TOGGLE (VIRTUAL TRY-ON)
// ============================================================
let heatmapActive = false;

function toggleFitHeatmap() {
  heatmapActive = !heatmapActive;
  const btn = document.getElementById('toggle-heatmap-btn');
  // Use existing tryon-canvas overlay for heatmap
  const canvas = document.getElementById('tryon-canvas');

  if (btn) btn.textContent = heatmapActive ? '🌡️ Heatmap OFF' : '🔥 Heatmap ON';

  if (!canvas) {
    showToast(heatmapActive ? '🌡️ Biometric fit heatmap activated.' : 'Heatmap hidden.');
    return;
  }

  if (heatmapActive) {
    // Size canvas to match container
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = rect.width || 380;
    canvas.height = rect.height || 480;
    canvas.style.opacity = '0.75';
    drawFitHeatmap(canvas);
    showToast('🌡️ Biometric fit pressure heatmap overlay activated.');
  } else {
    // Clear canvas
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    canvas.style.opacity = '0';
    showToast('Fit heatmap overlay cleared.');
  }
}

function drawFitHeatmap(canvas) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width || 280;
  const H = canvas.height || 400;

  ctx.clearRect(0, 0, W, H);

  // Gradient zones: green = perfect fit, yellow = slight, red = tight
  const zones = [
    { x: W/2, y: H * 0.18, r: 40, color: '#00C853', label: 'Shoulder' }, // good fit
    { x: W/2, y: H * 0.30, r: 55, color: '#FFD600', label: 'Chest' },     // slight
    { x: W/2, y: H * 0.46, r: 42, color: '#00C853', label: 'Waist' },     // good
    { x: W/2, y: H * 0.60, r: 50, color: '#00C853', label: 'Hip' },       // good
    { x: W/2, y: H * 0.80, r: 35, color: '#00C853', label: 'Length' }     // good
  ];

  zones.forEach(zone => {
    const gradient = ctx.createRadialGradient(zone.x, zone.y, 0, zone.x, zone.y, zone.r);
    gradient.addColorStop(0, zone.color + 'AA');
    gradient.addColorStop(1, zone.color + '00');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(zone.x, zone.y, zone.r, 0, Math.PI * 2);
    ctx.fill();

    // Label
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(zone.label, zone.x, zone.y + zone.r + 12);
  });
}

// ============================================================
// 27. SAVE TRY-ON SNAPSHOT
// ============================================================
function saveTryOnSnapshot() {
  const tryonImg = document.querySelector('#tryon-outfit-img');
  if (!tryonImg) { showToast('No try-on outfit loaded to snapshot.'); return; }

  const link = document.createElement('a');
  link.href = tryonImg.src;
  link.download = `FashionAI_TryOn_${Date.now()}.jpg`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  showToast('📸 Try-On snapshot saved to your downloads!');
}

// ============================================================
// 28. TAILOR KANBAN PIPELINE BOARD
// ============================================================
function renderTailorKanban() {
  const container = document.getElementById('tailor-kanban-container');
  if (!container) return;

  const currentTailor = state.tailors.find(t => t.id === state.selectedTailorId) || state.tailors[0];
  const tailorOrders = state.orders.filter(o => o.tailorId === currentTailor.id);

  const columns = [
    { key: 'Placed',        label: '📥 Incoming',       color: '#64748B' },
    { key: 'Accepted',      label: '✅ Accepted',        color: '#0284C7' },
    { key: 'Cutting',       label: '✂️ Cutting',          color: '#7C3AED' },
    { key: 'Stitching',     label: '🧵 Stitching',       color: '#D97706' },
    { key: 'Quality Check', label: '🔍 QC',              color: '#DC2626' },
    { key: 'Ready',         label: '📦 Ready',           color: '#059669' },
    { key: 'Delivered',     label: '🚚 Delivered',       color: '#10B981' }
  ];

  container.innerHTML = columns.map(col => {
    const cards = tailorOrders.filter(o => o.status === col.key);
    return `
      <div class="kanban-col">
        <div class="kanban-col-header" style="border-color: ${col.color}; color: ${col.color};">
          ${col.label}
          <span style="background:${col.color}22; color:${col.color}; border-radius:10px; padding:1px 7px; font-size:10px; font-family:var(--font-tech);">${cards.length}</span>
        </div>
        ${cards.length === 0
          ? `<div style="padding: 12px; text-align: center; color: var(--text-muted); font-size: 11px; opacity: 0.5;">Empty</div>`
          : cards.map(o => `
            <div class="kanban-card" onclick="tailorAdvanceOrderStatus('${o.id}')">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:6px;">
                <div>
                  <div style="font-size:11px; font-family:var(--font-tech); color:var(--neon-cyan); margin-bottom:3px;">#${o.id}</div>
                  <div style="font-size:12.5px; font-weight:600;">${o.designName}</div>
                  <div style="font-size:11px; color:var(--text-muted); margin-top:3px;">${o.customerName}</div>
                </div>
                <div style="font-size:11px; font-weight:700; color:var(--neon-cyan); font-family:var(--font-tech); white-space:nowrap;">₹${o.breakdown.tailoring.toLocaleString()}</div>
              </div>
              <div style="margin-top:8px; font-size:10px; color:var(--text-muted);">${o.specs.fabric} • ${o.specs.color}</div>
              <div style="margin-top:6px; font-size:10px; opacity:0.6;">Tap → Advance stage</div>
            </div>
          `).join('')
        }
      </div>
    `;
  }).join('');
}

// ============================================================
// 29. GLOBAL SEARCH HANDLER
// ============================================================
function handleGlobalSearch(query) {
  if (!query || query.trim().length < 2) return;
  const q = query.toLowerCase().trim();

  // Search designs
  const matchedDesign = state.designs.find(d =>
    d.title.toLowerCase().includes(q) ||
    d.category.toLowerCase().includes(q) ||
    d.fabric.toLowerCase().includes(q) ||
    d.style.toLowerCase().includes(q)
  );

  // Search tailors
  const matchedTailor = state.tailors.find(t =>
    t.name.toLowerCase().includes(q) ||
    t.location.toLowerCase().includes(q) ||
    t.specialtyText.toLowerCase().includes(q)
  );

  if (matchedDesign) {
    showToast(`🔍 Found: "${matchedDesign.title}" — opening design...`);
    setTimeout(() => {
      state.activeDesign = matchedDesign;
      renderDesignResultView();
      navigateToRoute('view-design-result');
    }, 400);
  } else if (matchedTailor) {
    showToast(`🔍 Found tailor: "${matchedTailor.name}" — opening profile...`);
    setTimeout(() => {
      viewTailorProfile(matchedTailor.id);
    }, 400);
  }
}

// ============================================================
// 30. 3D EXPLODED VIEW TRIGGER (CUSTOMIZER HUD - Handled above)
// ============================================================

// ============================================================
// 31. ADDITIONAL HUD UTILITY FUNCTIONS
// ============================================================

// ============================================================
// 33. STORED DATA PERSISTENCE HUB & SIMPLE FORMAT RENDERER
// ============================================================
let activeStoredDataTab = 'designs';

export function openStoredDataModal() {
  const modal = document.getElementById('stored-data-modal');
  if (!modal) return;

  // Update counts
  const dCount = document.getElementById('sd-designs-count');
  const oCount = document.getElementById('sd-orders-count');
  const tCount = document.getElementById('sd-tailors-count');

  if (dCount) dCount.textContent = state.designs.length;
  if (oCount) oCount.textContent = state.orders.length;
  if (tCount) tCount.textContent = state.tailors.length;

  renderStoredDataContent(activeStoredDataTab);
  modal.style.display = 'flex';
}

export function closeStoredDataModal() {
  const modal = document.getElementById('stored-data-modal');
  if (modal) modal.style.display = 'none';
}

export function switchStoredDataTab(tabName, btnEl) {
  activeStoredDataTab = tabName;
  if (btnEl && btnEl.parentElement) {
    const pills = btnEl.parentElement.querySelectorAll('.cat-pill');
    pills.forEach(p => p.classList.remove('active'));
    btnEl.classList.add('active');
  }
  renderStoredDataContent(tabName);
}

function renderStoredDataContent(tab) {
  const container = document.getElementById('stored-data-tab-content');
  if (!container) return;

  if (tab === 'designs') {
    container.innerHTML = `
      <div style="font-size: 12px; margin-bottom: 10px; color: var(--text-muted);">
        Total Saved Designs: <strong style="color: var(--neon-cyan);">${state.designs.length} Items</strong>
      </div>
      <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 12px;">
        ${state.designs.map(d => `
          <div class="simple-data-card white-template-card" style="padding: 10px; display: flex; gap: 10px; align-items: center;">
            <img src="${d.img}" style="width: 50px; height: 60px; object-fit: cover; border-radius: 6px;" alt="${d.title}">
            <div style="flex: 1; overflow: hidden;">
              <div style="font-size: 13px; font-weight: 700; text-overflow: ellipsis; overflow: hidden; white-space: nowrap;">${d.title}</div>
              <div style="font-size: 11px; color: var(--text-muted);">${d.category} • ${d.fabric}</div>
              <div style="font-size: 12px; font-weight: 700; color: var(--neon-cyan); margin-top: 2px;">₹${d.price.toLocaleString()}</div>
            </div>
            <span class="white-template-badge">${d.saved ? 'Saved' : 'Catalog'}</span>
          </div>
        `).join('')}
      </div>
    `;
  } else if (tab === 'orders') {
    container.innerHTML = `
      <div style="font-size: 12px; margin-bottom: 10px; color: var(--text-muted);">
        Total Active & Past Orders: <strong style="color: var(--neon-cyan);">${state.orders.length} Orders</strong>
      </div>
      <table class="simple-data-table">
        <thead>
          <tr>
            <th>Order ID</th>
            <th>Design</th>
            <th>Tailor</th>
            <th>Amount</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          ${state.orders.map(o => `
            <tr>
              <td style="font-family: var(--font-tech); font-weight: 700; color: var(--neon-cyan);">#${o.id}</td>
              <td style="font-weight: 600;">${o.designName}</td>
              <td style="color: var(--text-muted);">${o.tailorName}</td>
              <td style="font-weight: 700;">₹${o.amount.toLocaleString()}</td>
              <td><span class="white-template-badge">${o.status}</span></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  } else if (tab === 'biometrics') {
    const m = state.measurements;
    container.innerHTML = `
      <div style="font-size: 12px; margin-bottom: 12px; color: var(--text-muted);">
        Biometric Body Dimensions for <strong>${state.user.name}</strong>
      </div>
      <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px;">
        ${Object.entries(m).map(([key, val]) => `
          <div class="simple-data-card" style="flex-direction: column; align-items: flex-start;">
            <span style="font-size: 11px; text-transform: uppercase; color: var(--text-muted); font-family: var(--font-tech);">${key}</span>
            <span style="font-size: 18px; font-weight: 800; color: var(--neon-cyan); margin-top: 4px;">${val} cm</span>
          </div>
        `).join('')}
      </div>
    `;
  } else if (tab === 'tailors') {
    container.innerHTML = `
      <div style="font-size: 12px; margin-bottom: 10px; color: var(--text-muted);">
        Certified Guild Tailors: <strong style="color: var(--neon-cyan);">${state.tailors.length} Tailors</strong>
      </div>
      <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 12px;">
        ${state.tailors.map(t => `
          <div class="simple-data-card" style="gap: 12px; align-items: center;">
            <img src="${t.avatar}" style="width: 44px; height: 44px; border-radius: 50%; object-fit: cover;" alt="${t.name}">
            <div style="flex: 1;">
              <div style="font-size: 13px; font-weight: 700;">${t.name}</div>
              <div style="font-size: 11px; color: var(--text-muted);">${t.location}</div>
              <div style="font-size: 11px; color: var(--neon-cyan); margin-top: 2px;">★ ${t.rating} (${t.reviewsCount} reviews)</div>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  } else if (tab === 'messages') {
    const threadKeys = Object.keys(state.chatThreads);
    container.innerHTML = `
      <div style="font-size: 12px; margin-bottom: 10px; color: var(--text-muted);">
        Active Chat Threads: <strong style="color: var(--neon-cyan);">${threadKeys.length} Artisan Conversations</strong>
      </div>
      ${threadKeys.map(tid => {
        const tailor = state.tailors.find(t => t.id === tid) || { name: tid };
        const msgs = state.chatThreads[tid] || [];
        const lastMsg = msgs[msgs.length - 1] || {};
        return `
          <div class="simple-data-card" style="margin-bottom: 8px;">
            <div>
              <div style="font-size: 13px; font-weight: 700;">${tailor.name}</div>
              <div style="font-size: 12px; color: var(--text-muted); margin-top: 3px;">"${lastMsg.text || 'No messages'}"</div>
            </div>
            <div style="text-align: right;">
              <span style="font-size: 11px; font-family: var(--font-tech); color: var(--neon-cyan);">${msgs.length} msgs</span>
              <div style="font-size: 10px; color: var(--text-muted); margin-top: 2px;">${lastMsg.time || ''}</div>
            </div>
          </div>
        `;
      }).join('')}
    `;
  }
}

export function exportAppDataJSON() {
  const jsonStr = JSON.stringify(state, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `FashionAI_Stored_Data_${Date.now()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('📥 Complete LocalStorage data exported to JSON!');
}

export function resetAppDataToDefault() {
  if (confirm('Are you sure you want to reset all stored LocalStorage data back to factory defaults?')) {
    localStorage.removeItem('FASHIONAI_STATE_V1');
    showToast('🔄 LocalStorage reset! Reloading application...');
    setTimeout(() => {
      window.location.reload();
    }, 600);
  }
}

function adjustTryOnOverlay() {
  const canvas = document.getElementById('tryon-canvas');
  const scaleSlider = document.getElementById('tryon-scale-slider');
  const posYSlider = document.getElementById('tryon-posy-slider');
  if (!canvas) return;

  const scale = scaleSlider ? parseInt(scaleSlider.value) / 100 : 1;
  const posY = posYSlider ? parseInt(posYSlider.value) : 0;

  canvas.style.transform = `scaleX(${scale}) translateY(${posY}px)`;
  canvas.style.transition = 'transform 0.15s ease';
}

function resetTailorFilters() {
  const searchInput = document.getElementById('tailor-search-input');
  if (searchInput) searchInput.value = '';

  // Reset all filter selects
  ['tailor-filter-specialty', 'tailor-filter-sort'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.selectedIndex = 0;
  });

  renderTailorMarketplace(state.tailors);
  showToast('Filters reset. Showing all certified artisans.');
}

// Window Global Bindings
window.setStudioTheme = setStudioTheme;
window.applyStudioTheme = applyStudioTheme;
window.openStoredDataModal = openStoredDataModal;
window.closeStoredDataModal = closeStoredDataModal;
window.switchStoredDataTab = switchStoredDataTab;
window.exportAppDataJSON = exportAppDataJSON;
window.resetAppDataToDefault = resetAppDataToDefault;
