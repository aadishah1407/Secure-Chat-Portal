// Location verification for campus access
export const CAMPUS_LOCATION = {
  name: 'Navrachana University',
  address: 'Vasna-Bhayli Main Road, Bhayli, Vadodara - 391410, Gujarat, India',
  latitude: 22.292927,
  longitude: 73.122272,
  radiusMeters: 1000, // 1 km (1000 meters) allowed radius
};

export const getDistance = (lat1, lon1, lat2, lon2) => {
  // Haversine formula to calculate distance between two coordinates
  const R = 6371000; // Earth's radius in meters
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

export const isWithinCampus = (userLat, userLon) => {
  const distance = getDistance(
    CAMPUS_LOCATION.latitude,
    CAMPUS_LOCATION.longitude,
    userLat,
    userLon
  );
  return distance <= CAMPUS_LOCATION.radiusMeters;
};

export const requestLocationAccess = async () => {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported by your browser. Please use Chrome, Firefox, Safari, or Edge.'));
      return;
    }

    // Show a prompt to user before requesting location
    const userConfirmed = window.confirm(
      '🌍 Location Access Required\n\n' +
      'This app needs your location to verify you are on campus.\n' +
      'Your location will be checked against the campus coordinates.\n\n' +
      'Do you want to allow location access?\n\n' +
      'Note: Click "Allow" when your browser asks for permission.'
    );

    if (!userConfirmed) {
      reject(new Error('User denied location access request'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        console.log('✅ Location received:', {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
        });
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
        });
      },
      (error) => {
        console.error('❌ Geolocation error:', error);
        let errorMessage = 'Location access failed';
        
        switch(error.code) {
          case error.PERMISSION_DENIED:
            errorMessage = 'You denied location permission. Please enable it in your browser settings and try again.';
            break;
          case error.POSITION_UNAVAILABLE:
            errorMessage = 'Location information is unavailable. Please check your device settings.';
            break;
          case error.TIMEOUT:
            errorMessage = 'The request to get location timed out. Please try again.';
            break;
        }
        
        reject(new Error(errorMessage));
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,  // Increased timeout to 15 seconds
        maximumAge: 0,
      }
    );
  });
};
