import React, {useEffect, useMemo, useState} from 'react';
import {initializeApp, getApps, getApp} from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import {
  Award,
  CheckCircle2,
  Circle,
  Clock,
  Compass,
  Download,
  ExternalLink,
  FileText,
  Lock,
  LogOut,
  Menu,
  PlayCircle,
  RotateCcw,
  Sparkles,
  AlertTriangle,
  X,
} from 'lucide-react';
import {DEMO_COURSE, getAllLessons, type Lesson} from './data/demoCourse';

// ============================================================================
// CONFIGURACIÓN FIREBASE (idéntica a participa.html)
// ============================================================================
const firebaseConfig = {
  apiKey: 'AIzaSyDaHQSv6R0Lp5cercT73ZM3-1EZ9nwutw0',
  authDomain: 'somos-cuencas-mapa.firebaseapp.com',
  projectId: 'somos-cuencas-mapa',
  storageBucket: 'somos-cuencas-mapa.firebasestorage.app',
  messagingSenderId: '1014399122828',
  appId: '1:1014399122828:web:fb844146357e3a2ae22aa9',
};

const ADMIN_EMAIL = 'alejoblancop@gmail.com';
// Cambiar a false cuando decidas abrir la Escuela al público general
const BETA_ADMIN_ONLY = true;

const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const db = getFirestore(firebaseApp);
const googleProvider = new GoogleAuthProvider();

interface EnrollmentDoc {
  uid: string;
  email: string;
  displayName: string;
  courseId: string;
  startedAtMs: number;
  expiresAtMs: number;
  completedLessons: string[];
  missionNotes: Record<string, string>;
  certificateCode?: string;
  completedAtMs?: number;
  status: 'active' | 'completed';
}

function generateCertificateCode(uid: string): string {
  const shortUid = uid.slice(0, 4).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `SC-2026-${shortUid}-${rand}`;
}

export default function EscuelaApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  const [enrollment, setEnrollment] = useState<EnrollmentDoc | null>(null);
  const [loadingEnrollment, setLoadingEnrollment] = useState(false);
  const [saving, setSaving] = useState(false);

  const allLessons = useMemo(() => getAllLessons(DEMO_COURSE), []);
  const [activeLessonId, setActiveLessonId] = useState<string>(allLessons[0].id);
  const [missionDraft, setMissionDraft] = useState('');
  const [saveFeedback, setSaveFeedback] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isAdmin = Boolean(user && user.email === ADMIN_EMAIL);
  const isAuthorized = Boolean(user && (!BETA_ADMIN_ONLY || isAdmin));

  const activeLesson: Lesson = useMemo(
    () => allLessons.find((l) => l.id === activeLessonId) || allLessons[0],
    [allLessons, activeLessonId],
  );

  // 1. Escuchar sesión de Firebase Auth
  useEffect(() => {
    getRedirectResult(auth).catch(() => {});
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  // 2. Cargar inscripción del usuario en Firestore
  useEffect(() => {
    if (!user || !isAuthorized) {
      setEnrollment(null);
      return;
    }

    let cancelled = false;
    const loadEnrollment = async () => {
      setLoadingEnrollment(true);
      try {
        const ref = doc(db, 'escuela_inscripciones', `${user.uid}_${DEMO_COURSE.id}`);
        const snap = await getDoc(ref);
        if (!cancelled) {
          if (snap.exists()) {
            const data = snap.data() as EnrollmentDoc;
            setEnrollment(data);
          } else {
            setEnrollment(null);
          }
        }
      } catch (err) {
        console.error('Error cargando inscripción:', err);
      } finally {
        if (!cancelled) setLoadingEnrollment(false);
      }
    };

    loadEnrollment();
    return () => {
      cancelled = true;
    };
  }, [user, isAuthorized]);

  // 3. Sincronizar borrador de misión al cambiar de lección
  useEffect(() => {
    if (enrollment && enrollment.missionNotes) {
      setMissionDraft(enrollment.missionNotes[activeLesson.id] || '');
    } else {
      setMissionDraft('');
    }
    setSaveFeedback('');
  }, [activeLesson.id, enrollment]);

  // Cálculos de progreso y reloj individual
  const completedCount = enrollment ? enrollment.completedLessons.length : 0;
  const progressPct = Math.round((completedCount / allLessons.length) * 100);
  const isCourseCompleted = Boolean(enrollment && completedCount >= allLessons.length);

  const nowMs = Date.now();
  const remainingMs = enrollment ? enrollment.expiresAtMs - nowMs : 0;
  const remainingDays = Math.ceil(remainingMs / (1000 * 60 * 60 * 24));
  const isExpired = Boolean(enrollment && !isCourseCompleted && remainingMs <= 0);

  const handleGoogleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const e = err as {code?: string; message?: string};
      if (e?.code === 'auth/popup-blocked' || e?.code === 'auth/cancelled-popup-request') {
        await signInWithRedirect(auth, googleProvider);
      } else {
        setAuthError(e?.message || 'No se pudo iniciar sesión con Google.');
      }
    }
  };

  const handleEnroll = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const startMs = Date.now();
      const expiresMs = startMs + DEMO_COURSE.durationDaysFree * 24 * 60 * 60 * 1000;
      const newDoc: EnrollmentDoc = {
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || 'Participante',
        courseId: DEMO_COURSE.id,
        startedAtMs: startMs,
        expiresAtMs: expiresMs,
        completedLessons: [],
        missionNotes: {},
        status: 'active',
      };
      const ref = doc(db, 'escuela_inscripciones', `${user.uid}_${DEMO_COURSE.id}`);
      await setDoc(ref, {
        ...newDoc,
        creadoEn: serverTimestamp(),
        expiraEn: Timestamp.fromMillis(expiresMs),
      });
      setEnrollment(newDoc);
    } catch (err) {
      alert('No se pudo crear la matrícula. Verifica que las reglas de Firestore estén actualizadas.');
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMissionAndToggleComplete = async (markCompleted: boolean) => {
    if (!user || !enrollment) return;
    setSaving(true);
    setSaveFeedback('');
    try {
      const nextCompleted = new Set(enrollment.completedLessons);
      if (markCompleted) {
        nextCompleted.add(activeLesson.id);
      } else {
        nextCompleted.delete(activeLesson.id);
      }
      const completedArr = Array.from(nextCompleted);
      const nextNotes = {
        ...(enrollment.missionNotes || {}),
        [activeLesson.id]: missionDraft.trim(),
      };

      const finishedNow = completedArr.length >= allLessons.length;
      const certCode =
        finishedNow && !enrollment.certificateCode
          ? generateCertificateCode(user.uid)
          : enrollment.certificateCode || '';

      const updates: Partial<EnrollmentDoc> = {
        completedLessons: completedArr,
        missionNotes: nextNotes,
        status: finishedNow ? 'completed' : 'active',
        ...(certCode ? {certificateCode: certCode} : {}),
        ...(finishedNow && !enrollment.completedAtMs ? {completedAtMs: Date.now()} : {}),
      };

      const ref = doc(db, 'escuela_inscripciones', `${user.uid}_${DEMO_COURSE.id}`);
      await updateDoc(ref, {
        ...updates,
        actualizadoEn: serverTimestamp(),
      });

      setEnrollment({...enrollment, ...updates});
      setSaveFeedback(
        markCompleted
          ? 'Sesión completada y cuaderno de campo guardado.'
          : 'Progreso actualizado.',
      );
    } catch (err) {
      console.error(err);
      setSaveFeedback('Error guardando progreso. Revisa tu conexión.');
    } finally {
      setSaving(false);
    }
  };

  // Herramientas de simulación solo para administrador
  const adminSimulateExpiration = async (daysFromNow: number) => {
    if (!user || !enrollment || !isAdmin) return;
    const nextExp = Date.now() + daysFromNow * 24 * 60 * 60 * 1000;
    const ref = doc(db, 'escuela_inscripciones', `${user.uid}_${DEMO_COURSE.id}`);
    await updateDoc(ref, {
      expiresAtMs: nextExp,
      expiraEn: Timestamp.fromMillis(nextExp),
    });
    setEnrollment({...enrollment, expiresAtMs: nextExp});
  };

  const adminResetProgress = async () => {
    if (!user || !enrollment || !isAdmin) return;
    const startMs = Date.now();
    const expiresMs = startMs + DEMO_COURSE.durationDaysFree * 24 * 60 * 60 * 1000;
    const ref = doc(db, 'escuela_inscripciones', `${user.uid}_${DEMO_COURSE.id}`);
    const resetData: Partial<EnrollmentDoc> = {
      startedAtMs: startMs,
      expiresAtMs: expiresMs,
      completedLessons: [],
      missionNotes: {},
      certificateCode: '',
      status: 'active',
    };
    await updateDoc(ref, resetData);
    setEnrollment({...enrollment, ...resetData});
    setActiveLessonId(allLessons[0].id);
  };

  // Generador de Certificado PNG en el navegador (0 consumo de servidor)
  const handleDownloadCertificate = () => {
    if (!enrollment || !isCourseCompleted) return;
    const canvas = document.createElement('canvas');
    canvas.width = 1600;
    canvas.height = 1130;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Fondo blanco hueso y marco doble
    ctx.fillStyle = '#F8F9F6';
    ctx.fillRect(0, 0, 1600, 1130);
    ctx.strokeStyle = '#647759';
    ctx.lineWidth = 10;
    ctx.strokeRect(48, 48, 1504, 1034);
    ctx.strokeStyle = '#D4D7D0';
    ctx.lineWidth = 2;
    ctx.strokeRect(68, 68, 1464, 994);

    // Encabezado
    ctx.fillStyle = '#647759';
    ctx.font = '700 32px Outfit, sans-serif';
    ctx.fillText('SOMOS CUENCAS · ESCUELA VIRTUAL', 120, 155);

    ctx.fillStyle = '#B17F4D';
    ctx.font = '600 22px "IBM Plex Mono", monospace';
    ctx.fillText('COMUNIDAD, AGUA Y TERRITORIO', 120, 195);

    // Cuerpo del certificado
    ctx.fillStyle = '#5E6560';
    ctx.font = '500 26px Inter, sans-serif';
    ctx.fillText('CERTIFICA QUE', 120, 315);

    ctx.fillStyle = '#1C1E1D';
    ctx.font = '800 64px Outfit, sans-serif';
    ctx.fillText(enrollment.displayName || 'Participante', 120, 400);

    ctx.fillStyle = '#3A3F3D';
    ctx.font = '400 28px Inter, sans-serif';
    ctx.fillText(
      'completó satisfactoriamente las sesiones y misiones prácticas en territorio del curso:',
      120,
      485,
    );

    ctx.fillStyle = '#647759';
    ctx.font = '700 42px Outfit, sans-serif';
    ctx.fillText(DEMO_COURSE.title, 120, 565);

    // Línea separadora
    ctx.strokeStyle = '#D4D7D0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(120, 740);
    ctx.lineTo(1480, 740);
    ctx.stroke();

    const fecha = new Date(enrollment.completedAtMs || Date.now()).toLocaleDateString('es-CO', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    ctx.fillStyle = '#5E6560';
    ctx.font = '500 22px Inter, sans-serif';
    ctx.fillText(`Fecha de emisión: ${fecha}`, 120, 810);

    ctx.fillStyle = '#1C1E1D';
    ctx.font = '600 22px "IBM Plex Mono", monospace';
    ctx.fillText(
      `Código de verificación: ${enrollment.certificateCode || 'SC-2026-DEMO'}`,
      120,
      860,
    );

    ctx.fillStyle = '#6BA4AC';
    ctx.font = '600 22px Outfit, sans-serif';
    ctx.fillText('somoscuencas.com', 120, 965);

    const a = document.createElement('a');
    a.download = `certificado-somos-cuencas-${enrollment.certificateCode || 'piloto'}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
  };

  // ==========================================================================
  // PANTALLA DE CARGA INICIAL
  // ==========================================================================
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9F6] text-[#1C1E1D]">
        <p className="text-sm font-medium text-[#5E6560]">Cargando Escuela Virtual…</p>
      </div>
    );
  }

  // ==========================================================================
  // CANDADO DE PRIVACIDAD (OPCIÓN 1: SOLO ADMINISTRADOR EN FASE BETA)
  // ==========================================================================
  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-[#F8F9F6] text-[#1C1E1D] flex flex-col">
        <header className="h-[76px] border-b border-[#D4D7D0] bg-[#F9F9F7] flex items-center px-6">
          <a href="/" className="inline-flex items-center h-10">
            <img
              src="/logo-somos-cuencas-horizontal-color.svg"
              alt="Somos Cuencas"
              className="h-full w-auto"
            />
          </a>
        </header>

        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#D4D7D0] rounded-2xl p-8 shadow-sm text-center">
            <div className="w-12 h-12 rounded-full bg-[#EDF2EA] text-[#647759] flex items-center justify-center mx-auto mb-4">
              <Lock className="w-6 h-6" />
            </div>
            <span className="inline-block text-xs font-semibold uppercase tracking-wider px-3 py-1 rounded-full bg-[#FBF4EC] text-[#8E6133] mb-3">
              Módulo en construcción
            </span>
            <h1
              className="text-2xl font-bold text-[#1C1E1D] mb-2"
              style={{fontFamily: 'Outfit, sans-serif'}}
            >
              Escuela Virtual de Somos Cuencas
            </h1>
            <p className="text-sm text-[#5E6560] leading-relaxed mb-6">
              Estamos preparando nuestras rutas cortas de formación comunitaria sobre cuencas,
              cartografía social y veeduría del agua.
            </p>

            {user && !isAdmin ? (
              <div className="space-y-3">
                <p className="text-xs text-[#8A232D] bg-[#FDEFE9] border border-[#F0C8BC] rounded-lg p-3">
                  Tu cuenta ({user.email}) no tiene acceso a la fase privada de pruebas.
                </p>
                <button
                  type="button"
                  onClick={() => signOut(auth)}
                  className="w-full py-2.5 px-4 rounded-lg border border-[#D4D7D0] text-sm font-semibold hover:bg-[#F8F9F6]"
                >
                  Cerrar sesión
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#647759] text-white text-sm font-semibold hover:bg-[#4F6045] transition-colors"
                >
                  Acceso de pruebas (Administrador)
                </button>
                {authError && <p className="text-xs text-[#B94A34]">{authError}</p>}
              </div>
            )}

            <div className="mt-6 pt-5 border-t border-[#ECEEE9]">
              <a
                href="/"
                className="text-xs font-semibold text-[#647759] hover:underline"
              >
                ← Volver al visor cartográfico
              </a>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // ==========================================================================
  // INTERFAZ PRINCIPAL DE LA ESCUELA VIRTUAL
  // ==========================================================================
  const isCurrentLessonDone = Boolean(
    enrollment && enrollment.completedLessons.includes(activeLesson.id),
  );

  return (
    <div className="min-h-screen bg-[#F8F9F6] text-[#1C1E1D] flex flex-col">
      {/* Encabezado superior */}
      <header className="sticky top-0 z-30 h-[72px] border-b border-[#D4D7D0] bg-[#F9F9F7]/95 backdrop-blur flex items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-3">
          {enrollment && !isExpired && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-lg border border-[#D4D7D0] bg-white"
              aria-label="Abrir temario"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          )}
          <a href="/" className="inline-flex items-center h-9">
            <img
              src="/logo-somos-cuencas-horizontal-color.svg"
              alt="Somos Cuencas"
              className="h-full w-auto"
            />
          </a>
          <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#EDF2EA] text-[#4F6045]">
            Escuela Virtual · Beta privada
          </span>
        </div>

        <div className="flex items-center gap-3">
          {enrollment && (
            <div
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border ${
                isCourseCompleted
                  ? 'bg-[#EDF2EA] text-[#4F6045] border-[#C5D2BE]'
                  : isExpired
                    ? 'bg-[#FDEFE9] text-[#B94A34] border-[#EABEB2]'
                    : remainingDays <= 5
                      ? 'bg-[#FBF4EC] text-[#8E6133] border-[#E5C9AC]'
                      : 'bg-white text-[#3A3F3D] border-[#D4D7D0]'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              {isCourseCompleted
                ? 'Curso completado'
                : isExpired
                  ? 'Plazo gratuito vencido'
                  : `${remainingDays} ${remainingDays === 1 ? 'día restante' : 'días restantes'}`}
            </div>
          )}

          <button
            type="button"
            onClick={() => signOut(auth)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D4D7D0] bg-white text-xs font-semibold text-[#3A3F3D] hover:border-[#647759]"
            title={user?.email || ''}
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Salir</span>
          </button>
        </div>
      </header>

      {/* Barra de simulación exclusiva para pruebas del administrador */}
      {isAdmin && enrollment && (
        <div className="bg-[#1C1E1D] text-white px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[#D4D7D0]">
            <Sparkles className="w-3.5 h-3.5 text-[#B17F4D]" />
            MODO PRUEBA ADMIN · Progreso: {progressPct}%
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => adminSimulateExpiration(-1)}
              className="px-2.5 py-1 rounded bg-[#B94A34] hover:bg-[#9C3B28] font-semibold"
            >
              Simular plazo vencido
            </button>
            <button
              type="button"
              onClick={() => adminSimulateExpiration(30)}
              className="px-2.5 py-1 rounded bg-[#647759] hover:bg-[#4F6045] font-semibold"
            >
              Restaurar 30 días
            </button>
            <button
              type="button"
              onClick={adminResetProgress}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/15 hover:bg-white/25 font-semibold"
            >
              <RotateCcw className="w-3 h-3" />
              Reiniciar curso
            </button>
          </div>
        </div>
      )}

      {/* CONTENIDO PRINCIPAL */}
      {loadingEnrollment ? (
        <main className="flex-1 flex items-center justify-center p-8">
          <p className="text-sm text-[#5E6560]">Consultando tu matrícula y progreso…</p>
        </main>
      ) : !enrollment ? (
        /* VISTA 1: PORTADA DE INSCRIPCIÓN (ANTES DE ACTIVAR EL RELOJ) */
        <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10">
          <div className="bg-white border border-[#D4D7D0] rounded-2xl p-6 sm:p-10 shadow-sm">
            <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-[#647759] text-white mb-4">
              Curso Piloto · Acceso gratuito por {DEMO_COURSE.durationDaysFree} días
            </span>
            <h1
              className="text-3xl sm:text-4xl font-bold text-[#1C1E1D] leading-tight mb-3"
              style={{fontFamily: 'Outfit, sans-serif'}}
            >
              {DEMO_COURSE.title}
            </h1>
            <p className="text-[#3A3F3D] text-base leading-relaxed mb-6">
              {DEMO_COURSE.subtitle}
            </p>

            <div className="grid sm:grid-cols-3 gap-3 mb-8">
              <div className="p-4 rounded-xl bg-[#F8F9F6] border border-[#E2E5DD]">
                <div className="text-xs font-semibold text-[#5E6560] uppercase">Formato</div>
                <div className="text-sm font-bold text-[#1C1E1D] mt-1">
                  {DEMO_COURSE.totalDurationLabel}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-[#F8F9F6] border border-[#E2E5DD]">
                <div className="text-xs font-semibold text-[#5E6560] uppercase">Reloj individual</div>
                <div className="text-sm font-bold text-[#1C1E1D] mt-1">
                  {DEMO_COURSE.durationDaysFree} días desde que inicias
                </div>
              </div>
              <div className="p-4 rounded-xl bg-[#F8F9F6] border border-[#E2E5DD]">
                <div className="text-xs font-semibold text-[#5E6560] uppercase">Entregable</div>
                <div className="text-sm font-bold text-[#1C1E1D] mt-1">
                  Cuaderno de campo + Certificado
                </div>
              </div>
            </div>

            <div className="mb-8">
              <h2
                className="text-sm font-bold uppercase tracking-wider text-[#5E6560] mb-3"
                style={{fontFamily: 'Outfit, sans-serif'}}
              >
                Ruta del curso
              </h2>
              <div className="space-y-3">
                {DEMO_COURSE.modules.map((mod) => (
                  <div
                    key={mod.id}
                    className="p-4 rounded-xl border border-[#D4D7D0] bg-[#FAFAF8]"
                  >
                    <div className="text-xs font-mono text-[#647759] font-semibold">
                      {mod.number}
                    </div>
                    <div
                      className="text-base font-bold text-[#1C1E1D] mb-2"
                      style={{fontFamily: 'Outfit, sans-serif'}}
                    >
                      {mod.title}
                    </div>
                    <ul className="space-y-1.5 text-sm text-[#3A3F3D]">
                      {mod.lessons.map((les) => (
                        <li key={les.id} className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2">
                            <PlayCircle className="w-4 h-4 text-[#6BA4AC] shrink-0" />
                            {les.title}
                          </span>
                          <span className="text-xs font-mono text-[#5E6560] shrink-0">
                            {les.durationMin} min
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={handleEnroll}
              className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-[#647759] text-white font-semibold text-sm hover:bg-[#4F6045] transition-colors disabled:opacity-60"
            >
              {saving
                ? 'Activando tu matrícula…'
                : `Iniciar curso gratis (activa tu reloj de ${DEMO_COURSE.durationDaysFree} días)`}
            </button>
          </div>
        </main>
      ) : isExpired ? (
        /* VISTA 2: PANTALLA DE BLOQUEO CUANDO VENCE EL RELOJ INDIVIDUAL */
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#D4D7D0] rounded-2xl p-8 shadow-sm text-center">
            <div className="w-12 h-12 rounded-full bg-[#FDEFE9] text-[#B94A34] flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1
              className="text-2xl font-bold text-[#1C1E1D] mb-2"
              style={{fontFamily: 'Outfit, sans-serif'}}
            >
              Tu plazo gratuito de {DEMO_COURSE.durationDaysFree} días ha vencido
            </h1>
            <p className="text-sm text-[#3A3F3D] leading-relaxed mb-4">
              Alcanzaste un avance del <strong>{progressPct}%</strong> en{' '}
              <em>{DEMO_COURSE.title}</em>. Los videos siguen abiertos en nuestro canal de YouTube,
              pero el acceso al cuaderno de campo, las plantillas descargables y la certificación se
              ha pausado.
            </p>
            <div className="p-4 rounded-xl bg-[#FBF4EC] border border-[#E5C9AC] text-left text-xs text-[#6E451B] mb-6 space-y-1.5">
              <p className="font-bold">¿Cómo reactivar tu aula y conservar tu progreso?</p>
              <p>
                Puedes reactivar el acceso por 30 días adicionales mediante un aporte solidario a la
                Fundación Somos Cuencas. Tu avance actual ({completedCount}/{allLessons.length}{' '}
                sesiones) permanece guardado.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <a
                href="mailto:contacto@somoscuencas.com?subject=Reactivaci%C3%B3n%20aula%20virtual%20Somos%20Cuencas"
                className="px-5 py-2.5 rounded-xl bg-[#B17F4D] text-white text-sm font-semibold hover:bg-[#8E6133]"
              >
                Solicitar reactivación con aporte
              </a>
              <a
                href="https://www.youtube.com/@SomosCuencas"
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-2.5 rounded-xl border border-[#D4D7D0] text-sm font-semibold text-[#1C1E1D] hover:bg-[#F8F9F6]"
              >
                Ver videos en YouTube ↗
              </a>
            </div>
          </div>
        </main>
      ) : (
        /* VISTA 3: AULA ACTIVA (HÍBRIDO DOMESTIKA + EDX) */
        <div className="flex-1 max-w-7xl w-full mx-auto flex relative">
          {/* Riel lateral de módulos y progreso */}
          <aside
            className={`${
              mobileMenuOpen ? 'fixed inset-y-0 left-0 z-40 block w-80 shadow-xl' : 'hidden'
            } lg:block lg:static lg:w-80 shrink-0 bg-[#F9F9F7] border-r border-[#D4D7D0] p-5 overflow-y-auto`}
          >
            <div className="mb-5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#5E6560] mb-1.5">
                <span>Tu progreso</span>
                <span className="font-mono text-[#1C1E1D]">{progressPct}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#E2E5DD] overflow-hidden">
                <div
                  className="h-full bg-[#647759] transition-all duration-300"
                  style={{width: `${progressPct}%`}}
                />
              </div>
              <p className="text-[11px] text-[#5E6560] mt-2">
                {completedCount} de {allLessons.length} sesiones completadas
              </p>
            </div>

            {isCourseCompleted && (
              <button
                type="button"
                onClick={handleDownloadCertificate}
                className="w-full mb-5 py-2.5 px-3 rounded-xl bg-[#647759] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#4F6045]"
              >
                <Award className="w-4 h-4" />
                Descargar certificado PNG
              </button>
            )}

            <nav className="space-y-5" aria-label="Temario del curso">
              {DEMO_COURSE.modules.map((mod) => (
                <div key={mod.id}>
                  <div className="text-[11px] font-mono font-semibold uppercase text-[#647759]">
                    {mod.number}
                  </div>
                  <div
                    className="text-sm font-bold text-[#1C1E1D] mb-2"
                    style={{fontFamily: 'Outfit, sans-serif'}}
                  >
                    {mod.title}
                  </div>
                  <div className="space-y-1">
                    {mod.lessons.map((les) => {
                      const done = enrollment.completedLessons.includes(les.id);
                      const isActive = les.id === activeLesson.id;
                      return (
                        <button
                          key={les.id}
                          type="button"
                          onClick={() => {
                            setActiveLessonId(les.id);
                            setMobileMenuOpen(false);
                          }}
                          className={`w-full text-left p-2.5 rounded-lg border text-xs transition-colors flex items-start gap-2.5 ${
                            isActive
                              ? 'bg-white border-[#647759] text-[#1C1E1D] shadow-xs'
                              : 'bg-transparent border-transparent text-[#3A3F3D] hover:bg-white/70'
                          }`}
                        >
                          {done ? (
                            <CheckCircle2 className="w-4 h-4 text-[#647759] shrink-0 mt-0.5" />
                          ) : (
                            <Circle className="w-4 h-4 text-[#9EA59B] shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold leading-snug">{les.title}</div>
                            <div className="text-[11px] font-mono text-[#5E6560] mt-0.5">
                              {les.durationMin} min
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>
          </aside>

          {/* Área de clase */}
          <main className="flex-1 p-4 sm:p-8 max-w-4xl">
            {/* Reproductor ligero de YouTube */}
            <div className="w-full aspect-video rounded-xl overflow-hidden bg-[#1C1E1D] border border-[#D4D7D0] mb-6">
              <iframe
                className="w-full h-full"
                src={`https://www.youtube-nocookie.com/embed/${activeLesson.youtubeId}?rel=0`}
                title={activeLesson.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>

            <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
              <div>
                <h1
                  className="text-2xl sm:text-3xl font-bold text-[#1C1E1D]"
                  style={{fontFamily: 'Outfit, sans-serif'}}
                >
                  {activeLesson.title}
                </h1>
                <p className="text-sm text-[#5E6560] mt-1">
                  Duración estimada: {activeLesson.durationMin} minutos
                </p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSaveMissionAndToggleComplete(!isCurrentLessonDone)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                  isCurrentLessonDone
                    ? 'bg-[#EDF2EA] text-[#4F6045] border border-[#C5D2BE]'
                    : 'bg-[#647759] text-white hover:bg-[#4F6045]'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                {isCurrentLessonDone ? 'Sesión completada' : 'Marcar como completada'}
              </button>
            </div>

            {/* Objetivo claro */}
            <div className="p-4 rounded-xl bg-[#EAF3F4] border border-[#C4DCE0] mb-6">
              <div className="text-xs font-bold uppercase tracking-wider text-[#216C8A] mb-1">
                Objetivo de esta sesión
              </div>
              <p className="text-sm text-[#1C1E1D]">{activeLesson.objective}</p>
            </div>

            <p className="text-sm text-[#3A3F3D] leading-relaxed mb-6">{activeLesson.summary}</p>

            {/* Misión práctica en tu cuenca (Valor agregado frente a YouTube) */}
            <section className="p-5 sm:p-6 rounded-2xl bg-white border border-[#D4D7D0] mb-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="inline-flex items-center gap-2 text-sm font-bold text-[#1C1E1D]">
                  <Compass className="w-4 h-4 text-[#B17F4D]" />
                  <span>Cuaderno de campo · {activeLesson.missionTitle}</span>
                </div>
                {activeLesson.missionToolUrl && (
                  <a
                    href={activeLesson.missionToolUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#647759] hover:underline"
                  >
                    {activeLesson.missionToolLabel || 'Abrir herramienta'}
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              <p className="text-sm text-[#3A3F3D] mb-3">{activeLesson.missionPrompt}</p>

              <textarea
                value={missionDraft}
                onChange={(e) => setMissionDraft(e.target.value)}
                rows={4}
                placeholder="Escribe aquí tus hallazgos de territorio (se guardan en tu expediente personal)…"
                className="w-full rounded-xl border border-[#D4D7D0] bg-[#FAFAF8] p-3 text-sm text-[#1C1E1D] focus:outline-none focus:border-[#647759]"
              />

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-[#4F6045] font-medium">{saveFeedback}</span>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveMissionAndToggleComplete(true)}
                  className="px-4 py-2 rounded-lg bg-[#1C1E1D] text-white text-xs font-semibold hover:bg-[#3A3F3D] disabled:opacity-60"
                >
                  {saving ? 'Guardando…' : 'Guardar nota y completar sesión'}
                </button>
              </div>
            </section>

            {/* Recursos y plantillas descargables */}
            {activeLesson.resources.length > 0 && (
              <section className="p-5 rounded-2xl bg-[#F9F9F7] border border-[#D4D7D0] mb-6">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#5E6560] mb-3">
                  Caja de herramientas de esta sesión
                </h2>
                <div className="space-y-2">
                  {activeLesson.resources.map((res, idx) => (
                    <a
                      key={idx}
                      href={res.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white border border-[#E2E5DD] hover:border-[#647759] text-sm"
                    >
                      <span className="inline-flex items-center gap-2 font-medium text-[#1C1E1D]">
                        <FileText className="w-4 h-4 text-[#647759]" />
                        {res.label}
                      </span>
                      <Download className="w-4 h-4 text-[#5E6560]" />
                    </a>
                  ))}
                </div>
              </section>
            )}

            {/* Banner de Certificado al completar el 100% */}
            {isCourseCompleted && (
              <div className="p-6 rounded-2xl bg-[#EDF2EA] border border-[#C5D2BE] flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-mono font-semibold text-[#4F6045]">
                    CÓDIGO VERIFICABLE: {enrollment.certificateCode}
                  </div>
                  <h3
                    className="text-lg font-bold text-[#1C1E1D] mt-0.5"
                    style={{fontFamily: 'Outfit, sans-serif'}}
                  >
                    ¡Completaste el curso dentro del plazo!
                  </h3>
                  <p className="text-xs text-[#3A3F3D] mt-1">
                    Tu certificado ya está listo para descargar en formato PNG de alta resolución.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadCertificate}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#647759] text-white text-sm font-semibold hover:bg-[#4F6045]"
                >
                  <Award className="w-4 h-4" />
                  Descargar certificado
                </button>
              </div>
            )}
          </main>
        </div>
      )}
    </div>
  );
}
