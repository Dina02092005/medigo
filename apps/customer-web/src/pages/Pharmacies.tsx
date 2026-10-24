import React, { useState, useMemo, useEffect } from 'react';
import type { Pharmacy, Address, NavItem } from '../types';
import {
  Building2,
  MapPin,
  Clock,
  Truck,
  ShieldCheck,
  Check,
  Pill,
  FileUp,
  ArrowRight,
} from '../components/Icons';

export interface PharmaciesProps {
  pharmacies: Pharmacy[];
  selectedPharmacyId: string;
  selectedAddress: Address | null;
  onSelectPharmacy: (pharmacy: Pharmacy) => void;
  onNavigate: (nav: NavItem) => void;
  onOpenAddressManager: () => void;
}

export const Pharmacies: React.FC<PharmaciesProps> = ({
  pharmacies,
  selectedPharmacyId,
  selectedAddress,
  onSelectPharmacy,
  onNavigate,
  onOpenAddressManager,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [areaFilter, setAreaFilter] = useState(selectedAddress?.area || 'All');

  useEffect(() => {
    setAreaFilter(selectedAddress?.area || 'All');
  }, [selectedAddress?.area]);

  const uniqueAreas = useMemo(() => {
    const areas = Array.from(new Set(pharmacies.map((p) => p.area).filter(Boolean)));
    return ['All', ...areas];
  }, [pharmacies]);

  const filteredPharmacies = useMemo(() => {
    return pharmacies.filter((p) => {
      const matchesSearch =
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.area.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesArea = areaFilter === 'All' || p.area.toLowerCase() === areaFilter.toLowerCase();
      return matchesSearch && matchesArea;
    });
  }, [pharmacies, searchQuery, areaFilter]);

  return (
    <div>
      <div className="page-header-row">
        <div>
          <h1 className="page-heading">Select Fulfillment Pharmacy</h1>
          <p className="page-subheading">
            Verified licensed partner pharmacies authorized to inspect prescriptions, package medicines, and provide binding price estimates.
          </p>
        </div>
      </div>

      {/* Location delivery context */}
      <div
        style={{
          backgroundColor: '#f0fdf4',
          border: '1px solid #86efac',
          borderRadius: 12,
          padding: '14px 18px',
          marginBottom: 20,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 10,
              backgroundColor: '#dcfce7',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <MapPin size={22} color="#166534" />
          </div>
          <div>
            <span style={{ fontSize: 13.5, color: '#166534', fontWeight: 600 }}>
              Delivering to: {selectedAddress ? `${selectedAddress.label} · ${selectedAddress.line1}, ${selectedAddress.area}, ${selectedAddress.city}` : 'No Address Set'}
            </span>
            <p style={{ margin: '2px 0 0', fontSize: 12, color: '#15803d' }}>
              Pharmacies located in <span style={{ fontWeight: 600 }}>{selectedAddress?.area || 'your area'}</span> are eligible for Express 30-min Delivery. Other pharmacies provide Standard delivery.
            </p>
          </div>
        </div>
        <button
          type="button"
          className="btn-outline"
          style={{ padding: '6px 14px', fontSize: 12, backgroundColor: '#fff' }}
          onClick={onOpenAddressManager}
        >
          Change Location
        </button>
      </div>

      {/* Search & Area Filters */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
        <input
          type="search"
          className="form-input"
          style={{ flex: 1, minWidth: 260 }}
          placeholder="Search pharmacy by name or locality…"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
          {uniqueAreas.map((area) => (
            <button
              key={area}
              type="button"
              className={`category-tab-btn ${areaFilter === area ? 'active' : ''}`}
              onClick={() => setAreaFilter(area)}
            >
              {area === 'All' ? 'All Areas' : area}
            </button>
          ))}
        </div>
      </div>

      {/* Pharmacy Cards Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 18 }}>
        {filteredPharmacies.map((pharm) => {
          const isSelected = selectedPharmacyId === pharm.id;
          const isExpress = selectedAddress && selectedAddress.area.toLowerCase() === pharm.area.toLowerCase();

          return (
            <div key={pharm.id} className={`pharmacy-card-modern ${isSelected ? 'selected' : ''}`}>
              {isSelected && (
                <div
                  style={{
                    position: 'absolute',
                    top: -10,
                    right: 14,
                    backgroundColor: 'var(--color-primary)',
                    color: '#fff',
                    fontSize: 10,
                    fontWeight: 600,
                    padding: '3px 10px',
                    borderRadius: 12,
                    letterSpacing: 0.5,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <Check size={11} />
                  <span>CURRENTLY SELECTED</span>
                </div>
              )}

              <div>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, marginBottom: 14 }}>
                  <div
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 12,
                      backgroundColor: isSelected ? 'var(--color-primary-light)' : '#f3f4f6',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      color: 'var(--color-primary)',
                    }}
                  >
                    <Building2 size={24} />
                  </div>
                  <div>
                    <h3 style={{ margin: '0 0 4px', fontSize: 17, fontWeight: 600, color: 'var(--color-text-primary)' }}>
                      {pharm.name}
                    </h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span
                        style={{
                          fontSize: 11,
                          background: '#ecfdf5',
                          color: '#047857',
                          padding: '1px 7px',
                          borderRadius: 4,
                          fontWeight: 600,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <ShieldCheck size={12} />
                        <span>Verified License {pharm.licenseRef ? `· ${pharm.licenseRef}` : 'DL-TN/2024'}</span>
                      </span>
                      {pharm.distance && (
                        <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>{pharm.distance}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    fontSize: 12.5,
                    color: 'var(--color-text-secondary)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                    marginBottom: 16,
                    background: '#f9fbf9',
                    padding: 12,
                    borderRadius: 10,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <MapPin size={13} color="var(--color-primary)" />
                    <span><span style={{ fontWeight: 600 }}>Address:</span> {pharm.area}, Chennai, Tamil Nadu</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Clock size={13} color="var(--color-text-secondary)" />
                    <span><span style={{ fontWeight: 600 }}>Hours:</span> {pharm.operatingHours || '8:00 AM – 11:00 PM'}</span>
                  </div>
                  <div
                    style={{
                      color: isExpress ? '#15803d' : 'var(--color-text-secondary)',
                      fontWeight: isExpress ? 600 : 500,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <Truck size={13} color={isExpress ? '#15803d' : 'var(--color-text-secondary)'} />
                    <span>{isExpress ? 'Express 30-min Delivery to your address' : 'Standard 45–60 min Delivery'}</span>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 10 }}>
                {isSelected ? (
                  <>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{
                        flex: 1,
                        padding: '9px 14px',
                        fontSize: 13,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                      }}
                      onClick={() => onNavigate('medicines')}
                    >
                      <Pill size={14} />
                      <span>Choose Medicines</span>
                      <ArrowRight size={13} />
                    </button>
                    <button
                      type="button"
                      className="btn-outline"
                      style={{ padding: '9px 14px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      onClick={() => onNavigate('upload-rx')}
                    >
                      <FileUp size={14} />
                      <span>Upload Rx</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="btn-outline"
                    style={{
                      width: '100%',
                      padding: '9px 14px',
                      fontSize: 13,
                      fontWeight: 700,
                      borderColor: 'var(--color-primary)',
                      color: 'var(--color-primary)',
                    }}
                    onClick={() => onSelectPharmacy(pharm)}
                  >
                    Select This Pharmacy
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {!filteredPharmacies.length && (
        <p className="muted">
          No active pharmacies are listed for {areaFilter === 'All' ? 'this location' : areaFilter}. Choose another area or update your delivery address.
        </p>
      )}
    </div>
  );
};

export default Pharmacies;
