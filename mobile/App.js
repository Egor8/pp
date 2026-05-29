import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import DateTimePicker from "@react-native-community/datetimepicker";

import {
  CATEGORY_LABELS,
  CATEGORY_OPTIONS,
  COLORS,
  PRIORITY_OPTIONS,
  STATUS_COLORS,
  STATUS_LABELS,
  STATUS_OPTIONS,
} from "./constants";
import * as db from "./db";

function priorityBg(p) {
  if (p <= 2) return COLORS.priority1;
  if (p === 3) return COLORS.priority3;
  return COLORS.priority4;
}

function formatDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso + (iso.length === 10 ? "T00:00:00" : ""));
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("ru-RU");
}

function TaskForm({ visible, task, onClose, onSaved }) {
  const isEdit = !!task;
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("new");
  const [priority, setPriority] = useState(3);
  const [category, setCategory] = useState("work");
  const [dueDate, setDueDate] = useState(null);
  const [showDate, setShowDate] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setTitle(task?.title || "");
      setDescription(task?.description || "");
      setStatus(task?.status || "new");
      setPriority(task?.priority ?? 3);
      setCategory(task?.category || "work");
      setDueDate(task?.due_date ? new Date(task.due_date + "T00:00:00") : null);
      setShowDate(false);
    }
  }, [visible, task]);

  const save = async () => {
    if (!title.trim()) {
      Alert.alert("Ошибка", "Укажите название задачи");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        status,
        priority: Number(priority),
        category,
        due_date: dueDate ? dueDate.toISOString().slice(0, 10) : null,
      };
      if (isEdit) {
        await db.updateTask(task.id, payload);
      } else {
        await db.createTask(payload);
      }
      onSaved();
      onClose();
    } catch (e) {
      Alert.alert("Ошибка", String(e.message || e));
    } finally {
      setSaving(false);
    }
  };

  const ChipRow = ({ options, value, onChange, labels }) => (
    <View style={styles.chipRow}>
      {options.map((opt) => {
        const active = value === opt;
        const label = labels ? labels[opt] : String(opt);
        return (
          <TouchableOpacity
            key={String(opt)}
            style={[styles.chip, active && styles.chipActive]}
            onPress={() => onChange(opt)}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.modalRoot}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>{isEdit ? "Редактирование" : "Новая задача"}</Text>
          <TouchableOpacity onPress={onClose}>
            <Text style={styles.modalClose}>✕</Text>
          </TouchableOpacity>
        </View>
        <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>Название *</Text>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            placeholder="Введите название"
            maxLength={200}
          />
          <Text style={styles.label}>Описание</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={4}
            placeholder="Описание задачи"
          />
          <Text style={styles.label}>Статус</Text>
          <ChipRow options={STATUS_OPTIONS} value={status} onChange={setStatus} labels={STATUS_LABELS} />
          <Text style={styles.label}>Приоритет</Text>
          <ChipRow options={PRIORITY_OPTIONS} value={priority} onChange={setPriority} />
          <Text style={styles.label}>Категория</Text>
          <ChipRow
            options={CATEGORY_OPTIONS}
            value={category}
            onChange={setCategory}
            labels={CATEGORY_LABELS}
          />
          <Text style={styles.label}>Срок выполнения</Text>
          <View style={styles.dateRow}>
            <TouchableOpacity style={styles.dateBtn} onPress={() => setShowDate(true)}>
              <Text style={styles.dateBtnText}>
                {dueDate ? formatDate(dueDate.toISOString().slice(0, 10)) : "Выбрать дату"}
              </Text>
            </TouchableOpacity>
            {dueDate ? (
              <TouchableOpacity onPress={() => setDueDate(null)}>
                <Text style={styles.clearDate}>Очистить</Text>
              </TouchableOpacity>
            ) : null}
          </View>
          {showDate && (
            <DateTimePicker
              value={dueDate || new Date()}
              mode="date"
              display="default"
              onChange={(_, selected) => {
                setShowDate(false);
                if (selected) setDueDate(selected);
              }}
            />
          )}
        </ScrollView>
        <View style={styles.modalFooter}>
          <TouchableOpacity style={styles.btnSecondary} onPress={onClose}>
            <Text style={styles.btnSecondaryText}>Отмена</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.btnPrimary} onPress={save} disabled={saving}>
            <Text style={styles.btnPrimaryText}>{saving ? "..." : "Сохранить"}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState("");
  const [filterPriority, setFilterPriority] = useState("");
  const [search, setSearch] = useState("");
  const [formVisible, setFormVisible] = useState(false);
  const [editTask, setEditTask] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const items = await db.listTasks({
        status: filterStatus || undefined,
        priority: filterPriority || undefined,
        search,
      });
      setTasks(items);
    } catch (e) {
      Alert.alert("Ошибка БД", String(e.message || e));
    } finally {
      setLoading(false);
    }
  }, [filterStatus, filterPriority, search]);

  useEffect(() => {
    db.getDatabase()
      .then(() => setReady(true))
      .catch((e) => Alert.alert("Ошибка", "Не удалось открыть базу: " + e.message));
  }, []);

  useEffect(() => {
    if (ready) load();
  }, [ready, load]);

  const openNew = () => {
    setEditTask(null);
    setFormVisible(true);
  };

  const openEdit = (task) => {
    if (task.status === "done") {
      Alert.alert("Запрещено", "Выполненную задачу нельзя редактировать");
      return;
    }
    setEditTask(task);
    setFormVisible(true);
  };

  const confirmDelete = (task) => {
    Alert.alert("Удалить задачу?", task.title, [
      { text: "Отмена", style: "cancel" },
      {
        text: "Удалить",
        style: "destructive",
        onPress: async () => {
          await db.deleteTask(task.id);
          load();
        },
      },
    ]);
  };

  const renderTask = ({ item }) => (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: priorityBg(item.priority) }]}
      onPress={() =>
        Alert.alert(item.title, item.description || "Описание отсутствует")
      }
      onLongPress={() => openEdit(item)}
    >
      <View style={styles.cardTop}>
        <Text style={styles.cardTitle} numberOfLines={2}>
          {item.title}
        </Text>
        <View style={[styles.badge, { backgroundColor: STATUS_COLORS[item.status] }]}>
          <Text style={styles.badgeText}>{STATUS_LABELS[item.status]}</Text>
        </View>
      </View>
      <View style={styles.cardMeta}>
        <Text style={styles.metaText}>Приоритет: {item.priority}</Text>
        <Text style={styles.metaText}>{CATEGORY_LABELS[item.category]}</Text>
      </View>
      <View style={styles.cardBottom}>
        <Text style={styles.metaText}>Срок: {formatDate(item.due_date)}</Text>
        <View style={styles.cardActions}>
          <TouchableOpacity onPress={() => openEdit(item)} style={styles.smallBtn}>
            <Text style={styles.smallBtnText}>Изм.</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => confirmDelete(item)} style={styles.smallBtnDanger}>
            <Text style={styles.smallBtnDangerText}>Удал.</Text>
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );

  if (!ready) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingHint}>Инициализация базы данных...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <Text style={styles.headerTitle}>TaskManager</Text>
        <Text style={styles.headerSub}>Мобильная версия • локальная БД</Text>
      </View>

      <View style={styles.filters}>
        <TextInput
          style={styles.search}
          placeholder="Поиск по названию..."
          value={search}
          onChangeText={setSearch}
          placeholderTextColor="#999"
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
          <TouchableOpacity
            style={[styles.filterChip, !filterStatus && styles.filterChipOn]}
            onPress={() => setFilterStatus("")}
          >
            <Text style={[styles.filterChipText, !filterStatus && styles.filterChipTextOn]}>Все статусы</Text>
          </TouchableOpacity>
          {STATUS_OPTIONS.map((s) => (
            <TouchableOpacity
              key={s}
              style={[styles.filterChip, filterStatus === s && styles.filterChipOn]}
              onPress={() => setFilterStatus(filterStatus === s ? "" : s)}
            >
              <Text style={styles.filterChipText}>{STATUS_LABELS[s]}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <TouchableOpacity
            style={[styles.filterChip, !filterPriority && styles.filterChipOn]}
            onPress={() => setFilterPriority("")}
          >
            <Text style={styles.filterChipText}>Все приоритеты</Text>
          </TouchableOpacity>
          {PRIORITY_OPTIONS.map((p) => (
            <TouchableOpacity
              key={p}
              style={[styles.filterChip, filterPriority === String(p) && styles.filterChipOn]}
              onPress={() => setFilterPriority(filterPriority === String(p) ? "" : String(p))}
            >
              <Text style={styles.filterChipText}>P{p}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 24 }} color={COLORS.primary} />
      ) : (
        <FlatList
          data={tasks}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderTask}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={styles.empty}>Задачи не найдены. Нажмите «+» для создания.</Text>
          }
        />
      )}

      <TouchableOpacity style={styles.fab} onPress={openNew}>
        <Text style={styles.fabText}>+</Text>
      </TouchableOpacity>

      <TaskForm
        visible={formVisible}
        task={editTask}
        onClose={() => setFormVisible(false)}
        onSaved={load}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: COLORS.bg },
  loadingHint: { marginTop: 12, color: COLORS.muted },
  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  headerTitle: { color: COLORS.white, fontSize: 22, fontWeight: "700" },
  headerSub: { color: "rgba(255,255,255,0.85)", fontSize: 12, marginTop: 2 },
  filters: { padding: 12, backgroundColor: COLORS.white, borderBottomWidth: 1, borderColor: "#dee2e6" },
  search: {
    borderWidth: 1,
    borderColor: "#ced4da",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 8,
    backgroundColor: COLORS.white,
  },
  filterScroll: { marginBottom: 6 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: "#e9ecef",
    marginRight: 8,
  },
  filterChipOn: { backgroundColor: COLORS.primary },
  filterChipText: { fontSize: 13, color: "#333" },
  filterChipTextOn: { fontSize: 13, color: COLORS.white },
  list: { padding: 12, paddingBottom: 80 },
  card: {
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.06)",
  },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  cardTitle: { flex: 1, fontSize: 16, fontWeight: "600", marginRight: 8 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeText: { color: COLORS.white, fontSize: 11, fontWeight: "600" },
  cardMeta: { flexDirection: "row", justifyContent: "space-between", marginTop: 8 },
  metaText: { fontSize: 13, color: "#444" },
  cardBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
  },
  cardActions: { flexDirection: "row", gap: 8 },
  smallBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  smallBtnText: { color: COLORS.primary, fontSize: 12, fontWeight: "600" },
  smallBtnDanger: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.danger,
  },
  smallBtnDangerText: { color: COLORS.danger, fontSize: 12, fontWeight: "600" },
  empty: { textAlign: "center", color: COLORS.muted, marginTop: 40, fontSize: 15 },
  fab: {
    position: "absolute",
    right: 20,
    bottom: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.success,
    justifyContent: "center",
    alignItems: "center",
    elevation: 4,
  },
  fabText: { color: COLORS.white, fontSize: 28, lineHeight: 30, fontWeight: "300" },
  modalRoot: { flex: 1, backgroundColor: COLORS.bg },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    backgroundColor: COLORS.primary,
  },
  modalTitle: { color: COLORS.white, fontSize: 18, fontWeight: "700" },
  modalClose: { color: COLORS.white, fontSize: 22 },
  modalBody: { flex: 1, padding: 16 },
  modalFooter: {
    flexDirection: "row",
    padding: 16,
    gap: 12,
    borderTopWidth: 1,
    borderColor: "#dee2e6",
    backgroundColor: COLORS.white,
  },
  label: { fontSize: 14, fontWeight: "600", marginBottom: 6, marginTop: 8, color: "#333" },
  input: {
    borderWidth: 1,
    borderColor: "#ced4da",
    borderRadius: 8,
    padding: 10,
    backgroundColor: COLORS.white,
    fontSize: 15,
  },
  textArea: { minHeight: 90, textAlignVertical: "top" },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: "#e9ecef",
    marginBottom: 4,
  },
  chipActive: { backgroundColor: COLORS.primary },
  chipText: { fontSize: 13, color: "#333" },
  chipTextActive: { color: COLORS.white, fontWeight: "600" },
  dateRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  dateBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderRadius: 8,
  },
  dateBtnText: { color: COLORS.primary, fontWeight: "600" },
  clearDate: { color: COLORS.danger, fontWeight: "600" },
  btnPrimary: {
    flex: 1,
    backgroundColor: COLORS.primary,
    padding: 14,
    borderRadius: 8,
    alignItems: "center",
  },
  btnPrimaryText: { color: COLORS.white, fontWeight: "700" },
  btnSecondary: {
    flex: 1,
    backgroundColor: "#e9ecef",
    padding: 14,
    borderRadius: 8,
    alignItems: "center",
  },
  btnSecondaryText: { color: "#333", fontWeight: "600" },
});
