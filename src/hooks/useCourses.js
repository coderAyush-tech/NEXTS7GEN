import { useCallback, useEffect, useRef, useState } from 'react';
import usePricedCourses from './usePricedCourses';
import { fetchCourses } from '../services/api';

export default function useCourses({ loadOnMount = true } = {}) {
  const [courses, setCourses] = useState([]);
  const [status, setStatus] = useState(loadOnMount ? 'loading' : 'idle');
  const [error, setError] = useState(null);
  const controllerRef = useRef(null);

  const loadCourses = useCallback(async (background = false) => {
    if (background === true && controllerRef.current) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    if (background !== true) {
      setStatus('loading');
      setError(null);
    }

    try {
      const result = await fetchCourses({ signal: controller.signal });
      if (controller.signal.aborted) return;
      setError(null);
      setCourses(result);
      setStatus('success');
    } catch (requestError) {
      if (background === true || controller.signal.aborted || requestError.code === 'ABORTED') return;
      setCourses([]);
      setError(requestError);
      setStatus('error');
    } finally {
      if (controllerRef.current === controller) controllerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (loadOnMount) loadCourses();
    return () => controllerRef.current?.abort();
  }, [loadOnMount, loadCourses]);

  useEffect(() => {
    if (status !== 'success') return;
    // Refresh live edits without clearing a form, or keeping Render awake in idle tabs.
    let lastActivity = Date.now();
    let lastCheck = lastActivity;
    const check = () => {
      const now = Date.now();
      if (!document.hidden && now-lastActivity < 120000 && now-lastCheck >= 30000) {
        lastCheck = now;
        loadCourses(true);
      }
    };
    const active = () => { lastActivity = Date.now(); check(); };
    const shown = () => { if (!document.hidden) { lastCheck = 0; active(); } };
    const timer = setInterval(check,30000);
    document.addEventListener('visibilitychange',shown);
    window.addEventListener('pointerdown',active);
    window.addEventListener('keydown',active);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange',shown);
      window.removeEventListener('pointerdown',active);
      window.removeEventListener('keydown',active);
    };
  },[status,loadCourses]);

  const priced = usePricedCourses(courses);
  return { courses:priced, status, error, retry: loadCourses };
}
