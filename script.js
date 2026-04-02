import { initializeApp } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-app.js";
import {
  getDatabase,
  onValue,
  ref,
  remove,
  set,
  update,
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyAW2tKWb2q1B5ArB-9RQpgErU4YW_CSLAc",
  authDomain: "cjkim-todo-backend-1.firebaseapp.com",
  projectId: "cjkim-todo-backend-1",
  storageBucket: "cjkim-todo-backend-1.firebasestorage.app",
  messagingSenderId: "234763481335",
  appId: "1:234763481335:web:2a0524f087b984c96e63f2",
  databaseURL: "https://cjkim-todo-backend-1-default-rtdb.firebaseio.com/",
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const todosRef = ref(db, "todos");

const form = document.getElementById("todo-form");
const input = document.getElementById("todo-input");
const list = document.getElementById("todo-list");
const template = document.getElementById("todo-item-template");
const submitButton = form.querySelector('button[type="submit"]');

let todos = [];
let isSubmitting = false;

function getFirebaseErrorMessage(action, error) {
  const code = error?.code ?? "unknown";
  const message = error?.message ?? "알 수 없는 오류";
  const normalizedCode = String(code).toUpperCase();

  if (normalizedCode === "PERMISSION_DENIED" || normalizedCode === "PERMISSION-DENIED") {
    return `${action} 권한이 없습니다. Realtime Database 보안 규칙을 확인해주세요.\n(code: ${code})`;
  }

  if (normalizedCode === "UNAVAILABLE") {
    return `네트워크 또는 데이터베이스 연결 상태를 확인해주세요.\n(code: ${code})`;
  }

  return `${action}에 실패했습니다.\n(code: ${code})\n${message}`;
}

async function addTodoToFirebase(text) {
  const todoId = Date.now().toString();
  await set(ref(db, `todos/${todoId}`), {
    id: todoId,
    text,
    createdAtMs: Date.now(),
  });
}

async function updateTodoInFirebase(todoId, text) {
  await update(ref(db, `todos/${todoId}`), {
    text,
  });
}

async function deleteTodoFromFirebase(todoId) {
  await remove(ref(db, `todos/${todoId}`));
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = input.value.trim();

  if (!text || isSubmitting) {
    return;
  }

  isSubmitting = true;
  submitButton.disabled = true;
  const submitFailSafeTimer = setTimeout(() => {
    if (isSubmitting) {
      console.warn("저장이 지연되어 버튼을 다시 활성화합니다.");
      isSubmitting = false;
      submitButton.disabled = false;
    }
  }, 8000);

  try {
    await addTodoToFirebase(text);

    input.value = "";
    input.focus();
  } catch (error) {
    console.error("할 일 저장 중 오류가 발생했습니다.", error);
    alert(getFirebaseErrorMessage("할 일 저장", error));
  } finally {
    clearTimeout(submitFailSafeTimer);
    isSubmitting = false;
    submitButton.disabled = false;
  }
});

function renderTodos() {
  list.innerHTML = "";

  todos.forEach((todo) => {
    const node = template.content.firstElementChild.cloneNode(true);
    const textElement = node.querySelector(".todo-text");
    const editButton = node.querySelector(".edit-btn");
    const deleteButton = node.querySelector(".delete-btn");

    textElement.textContent = todo.text;

    editButton.addEventListener("click", async () => {
      const updatedText = prompt("할 일을 수정하세요", todo.text);

      if (updatedText === null) {
        return;
      }

      const trimmedText = updatedText.trim();

      if (!trimmedText) {
        alert("할 일 내용은 비워둘 수 없습니다.");
        return;
      }

      if (trimmedText === todo.text) {
        return;
      }

      editButton.disabled = true;
      deleteButton.disabled = true;

      try {
        await updateTodoInFirebase(todo.id, trimmedText);
      } catch (error) {
        console.error("할 일 수정 중 오류가 발생했습니다.", error);
        alert(getFirebaseErrorMessage("할 일 수정", error));
      } finally {
        editButton.disabled = false;
        deleteButton.disabled = false;
      }
    });

    deleteButton.addEventListener("click", async () => {
      const confirmed = confirm("이 할 일을 삭제할까요?");
      if (!confirmed) {
        return;
      }

      editButton.disabled = true;
      deleteButton.disabled = true;

      try {
        await deleteTodoFromFirebase(todo.id);
      } catch (error) {
        console.error("할 일 삭제 중 오류가 발생했습니다.", error);
        alert(getFirebaseErrorMessage("할 일 삭제", error));
      } finally {
        editButton.disabled = false;
        deleteButton.disabled = false;
      }
    });

    list.appendChild(node);
  });
}

function subscribeTodosFromFirebase() {
  onValue(
    todosRef,
    (snapshot) => {
      const data = snapshot.val();
      const todoValues = data ? Object.entries(data) : [];

      todos = todoValues
        .map(([id, todo]) => {
          const createdAtMs = typeof todo?.createdAtMs === "number" ? todo.createdAtMs : 0;
          return {
            id,
            text: todo?.text ?? "",
            createdAtMs,
          };
        })
        .filter((todo) => typeof todo.text === "string" && todo.text.trim() !== "")
        .sort((a, b) => b.createdAtMs - a.createdAtMs);

      renderTodos();
    },
    (error) => {
      console.error("할 일 목록 로딩 중 오류가 발생했습니다.", error);
      alert(getFirebaseErrorMessage("할 일 목록 로딩", error));
    }
  );
}

subscribeTodosFromFirebase();
