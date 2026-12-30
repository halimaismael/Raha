import React from 'react';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useCountry } from '../context/CountryContext';
import { colors, isMayaTheme } from '../theme/colors';

import WelcomeScreen from '../screens/auth/WelcomeScreen';
import UserWelcomeScreen from '../screens/auth/UserWelcomeScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';

import ProRoleChoiceScreen from '../screens/professional/ProRoleChoiceScreen';
import ProIndependentAuthScreen from '../screens/professional/ProIndependentAuthScreen';
import ProAgencyDriverLoginScreen from '../screens/professional/ProAgencyDriverLoginScreen';
import ProBookingsScreen from '../screens/professional/ProBookingsScreen';
import ProProfileScreen from '../screens/professional/ProProfileScreen';
import ProVehiclesScreen from '../screens/professional/ProVehiclesScreen';
import ProPricingScreen from '../screens/professional/ProPricingScreen';
import ProAvailabilityScreen from '../screens/professional/ProAvailabilityScreen';
import IndependentPendingScreen from '../screens/professional/IndependentPendingScreen';

import HomeScreen from '../screens/home/HomeScreen';
import MesServicesScreen from '../screens/home/MesServicesScreen';
import AgencyListScreen from '../screens/home/AgencyListScreen';
import VehicleListScreen from '../screens/home/VehicleListScreen';
import TripSearchScreen from '../screens/home/TripSearchScreen';
import MapExploreScreen from '../screens/home/MapExploreScreen';
import AvailableVehiclesScreen from '../screens/home/AvailableVehiclesScreen';
import ChooseProviderScreen from '../screens/home/ChooseProviderScreen';
import TripDetailsScreen from '../screens/home/TripDetailsScreen';
import CoursesIntroScreen from '../screens/home/CoursesIntroScreen';
import RentalIntroScreen from '../screens/home/RentalIntroScreen';
import RentalProviderChoiceScreen from '../screens/home/RentalProviderChoiceScreen';
import RentalFiltersScreen from '../screens/home/RentalFiltersScreen';
import RentalVehicleListScreen from '../screens/home/RentalVehicleListScreen';
import WeatherScreen from '../screens/home/WeatherScreen';
import NotificationsScreen from '../screens/home/NotificationsScreen';
import BecomeProfessionalScreen from '../screens/home/BecomeProfessionalScreen';
import LodgingScreen from '../screens/home/LodgingScreen';
import MwanaFormScreen from '../screens/home/MwanaFormScreen';
import MwanaAppointmentScreen from '../screens/home/MwanaAppointmentScreen';
import ReviewsScreen from '../screens/home/ReviewsScreen';
import ActivityDetailScreen from '../screens/booking/ActivityDetailScreen';
import ServiceSoonScreen from '../screens/home/ServiceSoonScreen';
import OtherServicesScreen from '../screens/home/OtherServicesScreen';

import BookingScreen from '../screens/booking/BookingScreen';
import RentalBookingScreen from '../screens/booking/RentalBookingScreen';
import PaymentScreen from '../screens/booking/PaymentScreen';
import MyBookingsScreen from '../screens/booking/MyBookingsScreen';
import ActivityScreen from '../screens/booking/ActivityScreen';
import PlanifierSortieScreen from '../screens/booking/PlanifierSortieScreen';

import TripTrackingScreen from '../screens/tracking/TripTrackingScreen';
// Courses à la demande (type Uber/Bolt)
import RideRequestScreen from '../screens/ride/RideRequestScreen';
import RideBookingScreen from '../screens/ride/RideBookingScreen';
import RideCalendarScreen from '../screens/ride/RideCalendarScreen';
import ElleIntroScreen from '../screens/elles/ElleIntroScreen';
import OutingsHomeScreen from '../screens/outings/OutingsHomeScreen';
import OutingCreateScreen from '../screens/outings/OutingCreateScreen';
import OutingRoomScreen from '../screens/outings/OutingRoomScreen';
import RideProposalsScreen from '../screens/ride/RideProposalsScreen';
import RideTrackingScreen from '../screens/ride/RideTrackingScreen';
import RideReceiptScreen from '../screens/ride/RideReceiptScreen';
import MyRidesScreen from '../screens/ride/MyRidesScreen';
import DriverModeScreen from '../screens/driver/DriverModeScreen';
import i18n from '../i18n';
import ProfileScreen from '../screens/profile/ProfileScreen';
import CountrySelectScreen from '../screens/onboarding/CountrySelectScreen';

const AuthStack = createNativeStackNavigator();
const HomeStack = createNativeStackNavigator();
const ServicesStack = createNativeStackNavigator();
const BookingsStack = createNativeStackNavigator();
const ClassicBookingsStack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();
const ProStack = createNativeStackNavigator();
const ProTabs = createBottomTabNavigator();
const ProfileStack = createNativeStackNavigator();
const OnboardingStack = createNativeStackNavigator();


// ---- Barre d'onglets « Raha » : carte blanche flottante, très arrondie ----

function useTabBarStyle() {
  const insets = useSafeAreaInsets();
  if (!isMayaTheme()) {
    return { height: 64, paddingBottom: 10, paddingTop: 8, borderTopColor: colors.line } as any;
  }
  return {
    height: 68,
    paddingTop: 8,
    paddingBottom: 8,
    marginHorizontal: 14,
    marginBottom: Math.max(insets.bottom, 12),
    borderRadius: 30,
    borderTopWidth: 0,
    backgroundColor: colors.white,
    position: 'relative' as const,
    shadowColor: '#5B3DD6',
    shadowOpacity: 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  };
}

const tabLabelStyle = { fontSize: 11, fontWeight: '700' as const };

function tabIcon(active: string, inactive: string) {
  return ({ color, focused }: { color: string; focused: boolean }) => (
    <Ionicons name={(focused ? active : inactive) as any} size={24} color={color} />
  );
}

// ---- Usager non connecté : choix du profil puis parcours usager/pro ----
function AuthNavigator() {
  return (
    <AuthStack.Navigator screenOptions={{ headerShown: false }}>
      <AuthStack.Screen name="Welcome" component={WelcomeScreen} />
      <AuthStack.Screen name="UserWelcome" component={UserWelcomeScreen} />
      <AuthStack.Screen name="Login" component={LoginScreen} />
      <AuthStack.Screen name="Register" component={RegisterScreen} />
      <AuthStack.Screen name="ProRoleChoice" component={ProRoleChoiceScreen} />
      <AuthStack.Screen name="ProIndependentAuth" component={ProIndependentAuthScreen} />
      <AuthStack.Screen name="ProAgencyDriverLogin" component={ProAgencyDriverLoginScreen} />
      <AuthStack.Screen name="BecomeProfessional" component={BecomeProfessionalScreen} />
      <AuthStack.Screen name="CountrySelect" component={CountrySelectScreen} />
    </AuthStack.Navigator>
  );
}

// Écrans partagés par les stacks Accueil et Mes services (recherche, réservation, paiement, suivi)
function sharedBookingScreens(Stack: typeof HomeStack) {
  return (
    <>
      <Stack.Screen name="AgencyList" component={AgencyListScreen} />
      <Stack.Screen name="VehicleList" component={VehicleListScreen} />
      <Stack.Screen name="TripSearch" component={TripSearchScreen} />
      <Stack.Screen name="MapExplore" component={MapExploreScreen} />
      <Stack.Screen name="ChooseProvider" component={ChooseProviderScreen} />
      <Stack.Screen name="TripDetails" component={TripDetailsScreen} />
      <Stack.Screen name="CoursesIntro" component={CoursesIntroScreen} />
      <Stack.Screen name="RentalIntro" component={RentalIntroScreen} />
      <Stack.Screen name="RentalProviderChoice" component={RentalProviderChoiceScreen} />
      <Stack.Screen name="RentalFilters" component={RentalFiltersScreen} />
      <Stack.Screen name="RentalVehicleList" component={RentalVehicleListScreen} />
      <Stack.Screen name="RentalBooking" component={RentalBookingScreen} />
      <Stack.Screen name="AvailableVehicles" component={AvailableVehiclesScreen} />
      <Stack.Screen name="PlanifierSortie" component={PlanifierSortieScreen} />
      <Stack.Screen name="Weather" component={WeatherScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="BecomeProfessional" component={BecomeProfessionalScreen} />
      <Stack.Screen name="Lodging" component={LodgingScreen} />
      <Stack.Screen name="MwanaForm" component={MwanaFormScreen} />
      <Stack.Screen name="MwanaAppointment" component={MwanaAppointmentScreen} />
      <Stack.Screen name="Booking" component={BookingScreen} />
      <Stack.Screen name="Payment" component={PaymentScreen} />
      <Stack.Screen name="MyBookings" component={MyBookingsScreen} />
      <Stack.Screen name="TripTracking" component={TripTrackingScreen} />
      <Stack.Screen name="RideRequest" component={RideRequestScreen} />
      <Stack.Screen name="RideBooking" component={RideBookingScreen} />
      <Stack.Screen name="RideCalendar" component={RideCalendarScreen} />
      <Stack.Screen name="ElleIntro" component={ElleIntroScreen} />
      <Stack.Screen name="OutingsHome" component={OutingsHomeScreen} />
      <Stack.Screen name="OutingCreate" component={OutingCreateScreen} />
      <Stack.Screen name="OutingRoom" component={OutingRoomScreen} />
      <Stack.Screen name="RideProposals" component={RideProposalsScreen} />
      <Stack.Screen name="RideTracking" component={RideTrackingScreen} />
      <Stack.Screen name="RideReceipt" component={RideReceiptScreen} />
      <Stack.Screen name="MyRides" component={MyRidesScreen} />
      <Stack.Screen name="ServiceSoon" component={ServiceSoonScreen} />
      <Stack.Screen name="Reviews" component={ReviewsScreen} />
      <Stack.Screen name="ActivityDetail" component={ActivityDetailScreen} />
      <Stack.Screen name="OtherServices" component={OtherServicesScreen} />
    </>
  );
}

function HomeStackNavigator() {
  return (
    <HomeStack.Navigator screenOptions={{ headerShown: false }}>
      <HomeStack.Screen name="HomeMain" component={HomeScreen} />
      {sharedBookingScreens(HomeStack)}
    </HomeStack.Navigator>
  );
}

function ServicesStackNavigator() {
  return (
    <ServicesStack.Navigator screenOptions={{ headerShown: false }}>
      <ServicesStack.Screen name="MesServicesMain" component={MesServicesScreen} />
      {sharedBookingScreens(ServicesStack)}
    </ServicesStack.Navigator>
  );
}

function BookingsStackNavigator() {
  return (
    <BookingsStack.Navigator screenOptions={{ headerShown: false }}>
      <BookingsStack.Screen name="ActivityMain" component={ActivityScreen} />
      {sharedBookingScreens(BookingsStack)}
    </BookingsStack.Navigator>
  );
}

// Profil + changement de pays
function ProfileStackNavigator() {
  return (
    <ProfileStack.Navigator screenOptions={{ headerShown: false }}>
      <ProfileStack.Screen name="ProfileMain" component={ProfileScreen} />
      <ProfileStack.Screen name="CountrySelect" component={CountrySelectScreen} />
      {sharedBookingScreens(ProfileStack)}
    </ProfileStack.Navigator>
  );
}

function MayaTabs() {
  const tabBarStyle = useTabBarStyle();
  const { t } = useTranslation();
  return (
    <Tabs.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ocean,
        tabBarInactiveTintColor: colors.slate,
        tabBarLabelStyle: tabLabelStyle,
        tabBarStyle,
      }}
    >
      <Tabs.Screen name="Accueil" component={HomeStackNavigator}
        options={{ title: t('maya.tabHome'), tabBarIcon: tabIcon('home', 'home-outline') }} />
      <Tabs.Screen name="Services" component={ServicesStackNavigator}
        options={{ title: t('maya.tabServices'), tabBarIcon: tabIcon('grid', 'grid-outline') }} />
      <Tabs.Screen name="Activité" component={BookingsStackNavigator}
        options={{ title: t('maya.tabActivity'), tabBarIcon: tabIcon('receipt', 'receipt-outline') }} />
      <Tabs.Screen name="Compte" component={ProfileStackNavigator}
        options={{ title: t('maya.tabAccount'), tabBarIcon: tabIcon('person', 'person-outline') }} />
    </Tabs.Navigator>
  );
}


// ---- Design d'origine (Comores) ----
function ClassicBookingsStackNavigator() {
  return (
    <ClassicBookingsStack.Navigator screenOptions={{ headerShown: false }}>
      <ClassicBookingsStack.Screen name="MyBookingsMain" component={MyBookingsScreen} />
      <ClassicBookingsStack.Screen name="TripTracking" component={TripTrackingScreen} />
    </ClassicBookingsStack.Navigator>
  );
}

function ClassicTabs() {
  return (
    <Tabs.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ocean,
        tabBarInactiveTintColor: colors.slate,
        tabBarStyle: { height: 64, paddingBottom: 10, paddingTop: 8, borderTopColor: colors.line },
      }}
    >
      <Tabs.Screen name="Accueil" component={HomeStackNavigator}
        options={{ tabBarIcon: ({ color }) => <Text style={{ fontSize: 20, color }}>🏠</Text> }} />
      <Tabs.Screen name="Mes services" component={ServicesStackNavigator}
        options={{ tabBarIcon: ({ color }) => <Text style={{ fontSize: 20, color }}>🧭</Text> }} />
      <Tabs.Screen name="Réservations" component={ClassicBookingsStackNavigator}
        options={{ tabBarIcon: ({ color }) => <Text style={{ fontSize: 20, color }}>🎫</Text> }} />
      <Tabs.Screen name="Profil" component={ProfileStackNavigator}
        options={{ tabBarIcon: ({ color }) => <Text style={{ fontSize: 20, color }}>👤</Text> }} />
    </Tabs.Navigator>
  );
}

function MainTabs() {
  return isMayaTheme() ? <MayaTabs /> : <ClassicTabs />;
}

// ---- Espace chauffeur indépendant ----
function IndependentDriverTabs() {
  const proTabBarStyle = useTabBarStyle();
  return (
    <ProTabs.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ocean,
        tabBarInactiveTintColor: colors.slate,
        tabBarLabelStyle: tabLabelStyle,
        tabBarStyle: proTabBarStyle,
      }}
    >
      <ProTabs.Screen name="DriverModeTab" component={DriverModeScreen} options={{ title: i18n.t('ride.driver.tab'), tabBarIcon: ({ color }) => <Text style={{ fontSize: 20, color }}>🟢</Text> }} />
      <ProTabs.Screen name="ProBookingsTab" component={ProBookingsScreen} options={{ title: 'Courses', tabBarIcon: ({ color }) => <Text style={{ fontSize: 20, color }}>🎫</Text> }} />
      <ProTabs.Screen name="ProVehiclesTab" component={ProVehiclesScreen} options={{ title: 'Véhicules', tabBarIcon: ({ color }) => <Text style={{ fontSize: 20, color }}>🚗</Text> }} />
      <ProTabs.Screen name="ProPricingTab" component={ProPricingScreen} options={{ title: 'Tarifs', tabBarIcon: ({ color }) => <Text style={{ fontSize: 20, color }}>💰</Text> }} />
      <ProTabs.Screen name="ProProfileTab" component={ProProfileScreen} options={{ title: 'Profil', tabBarIcon: ({ color }) => <Text style={{ fontSize: 20, color }}>👤</Text> }} />
    </ProTabs.Navigator>
  );
}

function IndependentDriverStack() {
  return (
    <ProStack.Navigator screenOptions={{ headerShown: false }}>
      <ProStack.Screen name="ProTabs" component={IndependentDriverTabs} />
      <ProStack.Screen name="ProVehicles" component={ProVehiclesScreen} />
      <ProStack.Screen name="ProPricing" component={ProPricingScreen} />
      <ProStack.Screen name="ProAvailability" component={ProAvailabilityScreen} />
    </ProStack.Navigator>
  );
}

// ---- Espace chauffeur d'agence ----
function AgencyDriverTabs() {
  const proTabBarStyle = useTabBarStyle();
  return (
    <ProTabs.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ocean,
        tabBarInactiveTintColor: colors.slate,
        tabBarLabelStyle: tabLabelStyle,
        tabBarStyle: proTabBarStyle,
      }}
    >
      <ProTabs.Screen name="DriverModeTab" component={DriverModeScreen} options={{ title: i18n.t('ride.driver.tab'), tabBarIcon: ({ color }) => <Text style={{ fontSize: 20, color }}>🟢</Text> }} />
      <ProTabs.Screen name="ProBookingsTab" component={ProBookingsScreen} options={{ title: 'Courses', tabBarIcon: ({ color }) => <Text style={{ fontSize: 20, color }}>🎫</Text> }} />
      <ProTabs.Screen name="ProProfileTab" component={ProProfileScreen} options={{ title: 'Profil', tabBarIcon: ({ color }) => <Text style={{ fontSize: 20, color }}>👤</Text> }} />
    </ProTabs.Navigator>
  );
}

function AgencyDriverStack() {
  return (
    <ProStack.Navigator screenOptions={{ headerShown: false }}>
      <ProStack.Screen name="ProTabs" component={AgencyDriverTabs} />
      <ProStack.Screen name="ProAvailability" component={ProAvailabilityScreen} />
    </ProStack.Navigator>
  );
}

// ---- Chauffeur indépendant dont le dossier n'est pas (ou plus) validé ----
function IndependentPendingStack() {
  return (
    <ProStack.Navigator screenOptions={{ headerShown: false }}>
      <ProStack.Screen name="IndependentPending" component={IndependentPendingScreen} />
    </ProStack.Navigator>
  );
}

export default function RootNavigator() {
  const { user, driverProfile, independentProfile, loading } = useAuth();
  const { ready: countryReady, needsSelection } = useCountry();
  if (loading || !countryReady) return null;

  let content;
  if (needsSelection) {
    // Premier lancement : choix du pays avant toute chose
    content = (
      <OnboardingStack.Navigator screenOptions={{ headerShown: false }}>
        <OnboardingStack.Screen name="CountrySelect" component={CountrySelectScreen} />
      </OnboardingStack.Navigator>
    );
  } else if (user) {
    content = <MainTabs />;
  } else if (independentProfile) {
    // Tant que le dossier n'est pas validé par Raha (statut PENDING, ou
    // suspendu), on ne montre jamais l'espace professionnel complet.
    content = independentProfile.status === 'APPROVED' ? <IndependentDriverStack /> : <IndependentPendingStack />;
  } else if (driverProfile) {
    content = <AgencyDriverStack />;
  } else {
    content = <AuthNavigator />;
  }

  return <NavigationContainer theme={isMayaTheme() ? { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: colors.sand } } : DefaultTheme}>{content}</NavigationContainer>;
}
