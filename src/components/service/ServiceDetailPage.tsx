"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { Service } from '@/types/service';
import { useBooking } from '@/context/BookingContext';
import ServiceDetailModal from '../ServiceDetailModal';

interface ServiceDetailPageProps {
  service: Service;
}

export default function ServiceDetailPage({ service }: ServiceDetailPageProps) {
  const [showModal, setShowModal] = useState(true);
  const { addToCart } = useBooking();

  const handleAddToCart = () => {
    addToCart(service);
  };

  const categorySlug = (service.category ?? '').toLowerCase();

  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-50 via-white to-purple-50">
      {/* Breadcrumb */}
      <div className="max-w-7xl mx-auto px-4 py-4">
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <Link href="/" className="hover:text-pink-600">Home</Link>
          <span>/</span>
          {categorySlug ? (
  <Link href={`/${categorySlug}`} className="hover:text-pink-600">
    {service.category}
  </Link>
) : (
  <span className="text-gray-500">{service.category ?? 'Uncategorized'}</span>
)}
          <span>/</span>
          <span className="text-gray-900 font-medium">{service.title}</span>
        </div>
      </div>

      {/* Use existing ServiceDetailModal component */}
      <ServiceDetailModal
        service={service}
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          window.history.back();
        }}
        onAddToCart={handleAddToCart}
        activeFaq={null}
        setActiveFaq={() => {}}
      />
    </div>
  );
}