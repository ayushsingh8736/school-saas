from pathlib import Path
def rep(path, replacements):
    p=Path(path); t=p.read_text(encoding='utf-8')
    for a,b in replacements:
        assert a in t, (path, a)
        t=t.replace(a,b)
    p.write_text(t,encoding='utf-8'); print('ok',path)

rep('frontend/src/pages/school/Attendance.jsx', [
    ("try { const { data } = await api.get(/school/classes/); setSections(data.data.sections || []); } catch { setSections([]); }",
     "try { const { data } = await api.get(`/school/classes/${cid}`); setSections(data.data.sections || []); } catch { setSections([]); }"),
])
rep('frontend/src/pages/school/Calendar.jsx', [
    ("try { await api.delete(/school/calendar/); await load(); } catch (err) { setError(apiErrorMessage(err)); }",
     "try { await api.delete(`/school/calendar/${id}`); await load(); } catch (err) { setError(apiErrorMessage(err)); }"),
])
rep('frontend/src/pages/school/Classes.jsx', [
    ("try { const { data } = await api.get(/school/classes/); setDetail(data.data); }",
     "try { const { data } = await api.get(`/school/classes/${id}`); setDetail(data.data); }"),
    ("await api.post(/school/classes//sections, { name: secForm.name, capacity: secForm.capacity || null, classTeacherId: secForm.classTeacherId || null });",
     "await api.post(`/school/classes/${manageId}/sections`, { name: secForm.name, capacity: secForm.capacity || null, classTeacherId: secForm.classTeacherId || null });"),
    ("try { await api.delete(/school/classes//sections/); await load(); await loadDetail(manageId); }",
     "try { await api.delete(`/school/classes/${manageId}/sections/${sectionId}`); await load(); await loadDetail(manageId); }"),
    ("await api.post(/school/classes//subjects, { name: subForm.name, code: subForm.code, isElective: !!subForm.isElective });",
     "await api.post(`/school/classes/${manageId}/subjects`, { name: subForm.name, code: subForm.code, isElective: !!subForm.isElective });"),
    ("await api.post(/school/classes//allocations, { teacherId: alForm.teacherId, subjectId: alForm.subjectId, sectionId: alForm.sectionId || null });",
     "await api.post(`/school/classes/${manageId}/allocations`, { teacherId: alForm.teacherId, subjectId: alForm.subjectId, sectionId: alForm.sectionId || null });"),
    ("try { await api.delete(/school/classes//allocations/); await loadDetail(manageId); }",
     "try { await api.delete(`/school/classes/${manageId}/allocations/${id}`); await loadDetail(manageId); }"),
])
rep('frontend/src/pages/school/Leaves.jsx', [
    ("try { await api.post(/school/leaves//approve, {}); setSuccess('Leave approved.'); await load(); }",
     "try { await api.post(`/school/leaves/${row.id}/approve`, {}); setSuccess('Leave approved.'); await load(); }"),
    ("await api.post(/school/leaves//reject, { decisionReason: decision.reason });",
     "await api.post(`/school/leaves/${decision.id}/reject`, { decisionReason: decision.reason });"),
])
rep('frontend/src/pages/school/Students.jsx', [
    ("try { const { data } = await api.get(/school/classes/); setSections(data.data.sections || []); }",
     "try { const { data } = await api.get(`/school/classes/${classId}`); setSections(data.data.sections || []); }"),
])
rep('frontend/src/pages/school/Timetable.jsx', [
    ("try { await api.delete(/school/timetable/); await load(); } catch (err) { setError(apiErrorMessage(err)); }",
     "try { await api.delete(`/school/timetable/${id}`); await load(); } catch (err) { setError(apiErrorMessage(err)); }"),
])
