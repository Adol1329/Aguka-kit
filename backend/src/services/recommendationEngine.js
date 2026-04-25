'use strict';

/**
 * Recommendation Engine
 * Generates farming advice based on sensor readings, crop type, and season.
 */

const { RecommendationModel } = require('../models/alert');
const { SensorModel } = require('../models/sensor');
const FarmModel = require('../models/farm');

const CROP_GUIDES = {
  maize: {
    optimal_moisture: { min: 50, max: 75 },
    optimal_temp: { min: 18, max: 32 },
    optimal_ph: { min: 5.8, max: 7.0 },
    water_per_day_mm: 6
  },
  beans: {
    optimal_moisture: { min: 45, max: 70 },
    optimal_temp: { min: 16, max: 30 },
    optimal_ph: { min: 6.0, max: 7.5 },
    water_per_day_mm: 5
  },
  sorghum: {
    optimal_moisture: { min: 35, max: 65 },
    optimal_temp: { min: 20, max: 35 },
    optimal_ph: { min: 5.5, max: 7.5 },
    water_per_day_mm: 4
  },
  potato: {
    optimal_moisture: { min: 55, max: 80 },
    optimal_temp: { min: 15, max: 25 },
    optimal_ph: { min: 4.8, max: 6.5 },
    water_per_day_mm: 7
  },
  vegetables: {
    optimal_moisture: { min: 55, max: 80 },
    optimal_temp: { min: 15, max: 28 },
    optimal_ph: { min: 6.0, max: 7.0 },
    water_per_day_mm: 8
  },
  default: {
    optimal_moisture: { min: 45, max: 75 },
    optimal_temp: { min: 15, max: 32 },
    optimal_ph: { min: 5.5, max: 7.5 },
    water_per_day_mm: 6
  }
};

function getCropGuide(crop_type) {
  const crop = (crop_type || '').toLowerCase();
  return CROP_GUIDES[crop] || CROP_GUIDES.default;
}

function generateRecommendations(farm, latestReadings) {
  const recommendations = [];
  const readings = {};
  for (const r of latestReadings) readings[r.sensor_type] = r.value;

  const guide = getCropGuide(farm.crop_type);

  // Soil moisture recommendation
  if (readings.soil_moisture !== undefined) {
    const m = readings.soil_moisture;
    if (m < guide.optimal_moisture.min) {
      recommendations.push({
        farm_id: farm.id,
        category: 'irrigation',
        title: 'Irrigation Needed',
        title_rw: 'Guhira Bisabwa',
        content: `Soil moisture is ${m}%, below the optimal range of ${guide.optimal_moisture.min}–${guide.optimal_moisture.max}% for ${farm.crop_type || 'your crop'}. Start irrigation soon.`,
        content_rw: `Ubunyihe bw'ubutaka ni ${m}%, munsi y'ubuziranenge bwa ${guide.optimal_moisture.min}–${guide.optimal_moisture.max}%. Tangira guhira vuba.`,
        priority: 3
      });
    } else if (m > guide.optimal_moisture.max) {
      recommendations.push({
        farm_id: farm.id,
        category: 'irrigation',
        title: 'Reduce Irrigation',
        title_rw: 'Gabanya Guhira',
        content: `Soil moisture is ${m}%, above the optimal range for ${farm.crop_type || 'your crop'}. Reduce or pause irrigation to prevent root rot.`,
        content_rw: `Ubunyihe bw'ubutaka ni ${m}%, burenze ubuziranenge. Hagarika guhira kugira ngo ibihingwa bikunde.`,
        priority: 2
      });
    } else {
      recommendations.push({
        farm_id: farm.id,
        category: 'irrigation',
        title: 'Soil Moisture Optimal',
        title_rw: 'Ubunyihe Buri Neza',
        content: `Soil moisture is ${m}%, within the optimal range. Your ${farm.crop_type || 'crop'} is well hydrated.`,
        content_rw: `Ubunyihe bw'ubutaka ni ${m}%, buri neza. Ibihingwa byawe birara.`,
        priority: 1
      });
    }
  }

  // Temperature recommendation
  if (readings.temperature !== undefined) {
    const t = readings.temperature;
    if (t > guide.optimal_temp.max) {
      recommendations.push({
        farm_id: farm.id,
        category: 'weather',
        title: 'High Temperature Alert',
        title_rw: 'Ubushyuhe Bwinshi',
        content: `Temperature is ${t}°C, above the optimal ${guide.optimal_temp.max}°C for ${farm.crop_type || 'your crop'}. Consider providing shade or increasing irrigation frequency.`,
        content_rw: `Ubushyuhe ni ${t}°C, burenze ${guide.optimal_temp.max}°C. Shyira igitutu cyangwa ongereza guhira.`,
        priority: 2
      });
    } else if (t < guide.optimal_temp.min) {
      recommendations.push({
        farm_id: farm.id,
        category: 'weather',
        title: 'Low Temperature Warning',
        title_rw: 'Ubushyuhe Buri Hasi',
        content: `Temperature is ${t}°C, below the optimal minimum of ${guide.optimal_temp.min}°C. Protect sensitive crops from cold stress.`,
        content_rw: `Ubushyuhe ni ${t}°C, munsi ya ${guide.optimal_temp.min}°C. Kurinda ibihingwa bitagira ubushyuhe.`,
        priority: 2
      });
    }
  }

  // Soil pH recommendation
  if (readings.soil_ph !== undefined) {
    const ph = readings.soil_ph;
    if (ph < guide.optimal_ph.min) {
      recommendations.push({
        farm_id: farm.id,
        category: 'soil',
        title: 'Soil Too Acidic',
        title_rw: 'Ubutaka Bufite Acide Nyinshi',
        content: `Soil pH is ${ph}, below the optimal range of ${guide.optimal_ph.min}–${guide.optimal_ph.max} for ${farm.crop_type || 'your crop'}. Apply agricultural lime to raise pH.`,
        content_rw: `pH y'ubutaka ni ${ph}, munsi y'ubuziranenge. Shyira lime mu murima kugira ngo pH izamuke.`,
        priority: 2
      });
    } else if (ph > guide.optimal_ph.max) {
      recommendations.push({
        farm_id: farm.id,
        category: 'soil',
        title: 'Soil Too Alkaline',
        title_rw: 'Ubutaka Bugaragaza Inashyo',
        content: `Soil pH is ${ph}, above the optimal range for ${farm.crop_type || 'your crop'}. Apply sulfur or acidic compost to lower pH.`,
        content_rw: `pH y'ubutaka ni ${ph}, burenze ubuziranenge. Shyira sulfur mu murima kugira ngo pH imanuke.`,
        priority: 2
      });
    }
  }

  // Rainfall recommendation
  if (readings.rainfall !== undefined && readings.rainfall > 5) {
    recommendations.push({
      farm_id: farm.id,
      category: 'irrigation',
      title: 'Rain Detected – Skip Irrigation',
      title_rw: 'Imvura Igwa – Hagarika Guhira',
      content: `Rainfall detected (${readings.rainfall}mm). Skip scheduled irrigation to conserve water and avoid waterlogging.`,
      content_rw: `Imvura igwa (${readings.rainfall}mm). Hagarika guhira kugira ngo urinde amazi.`,
      priority: 3
    });
  }

  return recommendations;
}

async function refreshRecommendations(farm_id) {
  const farm = FarmModel.findById(farm_id);
  if (!farm) return [];

  const latestReadings = SensorModel.getLatestByFarm(farm_id);
  if (!latestReadings.length) return [];

  RecommendationModel.clearOld(farm_id);
  const recs = generateRecommendations(farm, latestReadings);
  const saved = [];
  for (const r of recs) {
    saved.push(RecommendationModel.create(r));
  }
  return saved;
}

module.exports = { refreshRecommendations, generateRecommendations, getCropGuide, CROP_GUIDES };
