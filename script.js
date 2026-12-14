
const API_URL = "https://grass-on-bugs.onrender.com";
const TOKEN_KEY = "grassOnBugsToken";

// ELEMENTOS PRINCIPALES
const input = document.getElementById("imageInput");
const preview = document.getElementById("preview");
const previewImage = document.getElementById("previewImage");
const fileName = document.getElementById("fileName");
const dropArea = document.getElementById("dropArea");
const loadingMessage = document.getElementById("loadingMessage");
const errorMessage = document.getElementById("errorMessage");
const identificationResult = document.getElementById("identificationResult");
const resultContent = document.getElementById("resultContent");
const historyList = document.getElementById("historyList");
const historyCount = document.getElementById("historyCount");
const questionForm = document.getElementById("questionForm");
const questionInput = document.getElementById("questionInput");
const chatMessages = document.getElementById("chatMessages");
const questionStatus = document.getElementById("questionStatus");
const sendQuestion = document.getElementById("sendQuestion");

// AUTENTICACION
const authSection = document.getElementById("authSection");
const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");
const resetForm = document.getElementById("resetForm");
const forgotForm = document.getElementById("forgotForm");
const authMessage = document.getElementById("authMessage");
const authTitle = document.getElementById("authTitle");
const authSubtitle = document.getElementById("authSubtitle");
const accountArea = document.getElementById("accountArea");
const accountName = document.getElementById("accountName");
const scanSection = document.getElementById("escanear");
const historySection = document.getElementById("historial");

let currentInsectInfo = "";
let analyzing = false;
let currentUser = null;
let resetToken = new URLSearchParams(window.location.search).get("token");

// ======================================
// SESION Y AUTENTICACION
// ======================================

function getToken() {
    return localStorage.getItem(TOKEN_KEY);
}

function saveSession(data) {
    if (!data || !data.token || !data.usuario) {
        throw new Error("El servidor no devolvió una sesión válida.");
    }

    localStorage.setItem(TOKEN_KEY, data.token);
    currentUser = data.usuario;

    updateAccessUI();
    loadHistory();
}

function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    currentUser = null;
    updateAccessUI();
}

async function apiFetch(url, options = {}) {
    const headers = new Headers(options.headers || {});
    const token = getToken();

    if (token) {
        headers.set("Authorization", `Bearer ${token}`);
    }

    const response = await fetch(url, { ...options, headers });

    if (response.status === 401 && token) {
        clearSession();
        showAuthForm("login");
        showAuthMessage(
            "Tu sesión expiró. Inicia sesión nuevamente.",
            "error"
        );
    }

    return response;
}

function updateAccessUI() {
    const loggedIn = Boolean(currentUser && getToken());

    authSection.hidden = loggedIn;
    scanSection.hidden = !loggedIn;
    historySection.hidden = !loggedIn;
    accountArea.hidden = !loggedIn;

    if (loggedIn) {
        accountName.textContent =
            `Hola, ${currentUser.name || currentUser.email}`;
    }

    if (!loggedIn) {
        historyList.innerHTML =
            '<p class="history-loading">Inicia sesión para consultar tu historial.</p>';

        historyCount.textContent = "0 registros";
    }
}

function showAuthMessage(message, type = "info") {
    authMessage.textContent = message;
    authMessage.className = `auth-message ${type}`;
    authMessage.hidden = false;
}

function clearAuthMessage() {
    authMessage.textContent = "";
    authMessage.hidden = true;
    authMessage.className = "auth-message";
}

function showAuthForm(formName) {
    [loginForm, registerForm, resetForm, forgotForm].forEach(form => {
        form.hidden = true;
    });

    const forms = {
        login: loginForm,
        register: registerForm,
        reset: resetForm,
        forgot: forgotForm
    };

    if (forms[formName]) {
        forms[formName].hidden = false;
    }

    document.getElementById("loginLinks").hidden =
        formName !== "login";

    document.getElementById("registerLinks").hidden =
        formName !== "register";

    document.getElementById("forgotLinks").hidden =
        formName !== "forgot";

    clearAuthMessage();

    const titles = {
        login: [
            "Bienvenido de nuevo",
            "Inicia sesión para continuar explorando."
        ],
        register: [
            "Crea tu cuenta",
            "Guarda tus descubrimientos y consulta tu historial."
        ],
        reset: [
            "Nueva contraseña",
            "Elige una contraseña segura para tu cuenta."
        ],
        forgot: [
            "Recuperar contraseña",
            "Te enviaremos un enlace a tu correo si existe una cuenta."
        ]
    };

    authTitle.textContent = titles[formName][0];
    authSubtitle.textContent = titles[formName][1];
}

// VALIDAR SESION AL ABRIR LA PAGINA
async function initializeAuth() {
    updateAccessUI();

    // Si viene desde el enlace de recuperación
    if (resetToken) {
        showAuthForm("reset");
        resetForm.elements.token.value = resetToken;
        return;
    }

    const token = getToken();

    if (!token) {
        showAuthForm("login");
        return;
    }

    try {
        const response = await apiFetch(`${API_URL}/api/auth/me`);
        const data = await response.json();

        if (!response.ok || data.estado !== "correcto") {
            throw new Error(data.mensaje || "Sesión no válida.");
        }

        currentUser = data.usuario;
        updateAccessUI();

        await loadHistory();

    } catch (error) {
        clearSession();
        showAuthForm("login");
    }
}

// ======================================
// INICIO DE SESION
// ======================================

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearAuthMessage();

    const email = loginForm.elements.email.value.trim();
    const password = loginForm.elements.password.value;

    try {
        const response = await fetch(`${API_URL}/api/auth/login`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (!response.ok || data.estado !== "correcto") {
            throw new Error(
                data.mensaje || "No se pudo iniciar sesión."
            );
        }

        saveSession(data);
        loginForm.reset();

    } catch (error) {
        showAuthMessage(error.message, "error");
    }
});

// ======================================
// REGISTRO
// ======================================

registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearAuthMessage();

    const name = registerForm.elements.name.value.trim();
    const email = registerForm.elements.email.value.trim();
    const password = registerForm.elements.password.value;
    const confirmPassword =
        registerForm.elements.confirmPassword.value;

    if (password !== confirmPassword) {
        showAuthMessage(
            "Las contraseñas no coinciden.",
            "error"
        );
        return;
    }

    try {
        const response = await fetch(`${API_URL}/api/auth/register`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                name,
                email,
                password
            })
        });

        const data = await response.json();

        if (!response.ok || data.estado !== "correcto") {
            throw new Error(
                data.mensaje || "No se pudo crear la cuenta."
            );
        }

        saveSession(data);
        registerForm.reset();

    } catch (error) {
        showAuthMessage(error.message, "error");
    }
});

// ======================================
// RECUPERAR CONTRASEÑA
// ======================================

forgotForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearAuthMessage();

    try {
        const response = await fetch(
            `${API_URL}/api/auth/forgot-password`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    email: forgotForm.elements.email.value.trim()
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.mensaje || "No se pudo enviar la solicitud."
            );
        }

        showAuthMessage(data.mensaje, "success");
        forgotForm.reset();

    } catch (error) {
        showAuthMessage(error.message, "error");
    }
});

// CAMBIAR CONTRASEÑA
resetForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearAuthMessage();

    const token = resetForm.elements.token.value.trim();
    const password = resetForm.elements.password.value;
    const confirmPassword =
        resetForm.elements.confirmPassword.value;

    if (password !== confirmPassword) {
        showAuthMessage(
            "Las contraseñas no coinciden.",
            "error"
        );
        return;
    }

    try {
        const response = await fetch(
            `${API_URL}/api/auth/reset-password`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    token,
                    password
                })
            }
        );

        const data = await response.json();

        if (!response.ok || data.estado !== "correcto") {
            throw new Error(
                data.mensaje || "No se pudo cambiar la contraseña."
            );
        }

        resetForm.reset();
        resetToken = null;

        window.history.replaceState(
            {},
            document.title,
            window.location.pathname
        );

        showAuthForm("login");

        showAuthMessage(
            "Contraseña actualizada. Ya puedes iniciar sesión.",
            "success"
        );

    } catch (error) {
        showAuthMessage(error.message, "error");
    }
});

// CAMBIAR ENTRE FORMULARIOS
document.getElementById("showRegister").addEventListener(
    "click",
    () => showAuthForm("register")
);

document.getElementById("showLogin").addEventListener(
    "click",
    () => showAuthForm("login")
);

document.getElementById("showForgot").addEventListener(
    "click",
    () => showAuthForm("forgot")
);

document.getElementById("backToLogin").addEventListener(
    "click",
    () => showAuthForm("login")
);

// CERRAR SESION
document.getElementById("logoutButton").addEventListener("click", () => {
    clearSession();
    showAuthForm("login");

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
});

// ======================================
// INICIO DE SESION CON GOOGLE
// ======================================

window.handleGoogleCredential = async function (response) {
    try {
        const result = await fetch(`${API_URL}/api/auth/google`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                credential: response.credential
            })
        });

        const data = await result.json();

        if (!result.ok || data.estado !== "correcto") {
            throw new Error(
                data.mensaje || "No se pudo iniciar sesión con Google."
            );
        }

        saveSession(data);

    } catch (error) {
        showAuthMessage(error.message, "error");
    }
};

function initializeGoogleButton() {
    const clientId = document.querySelector(
        'meta[name="google-client-id"]'
    )?.content;

    const container = document.getElementById("googleButton");

    if (!clientId || clientId.includes("REEMPLAZAR")) {
        container.innerHTML =
            '<p class="google-note">El acceso con Google estará disponible cuando configuremos las credenciales.</p>';
        return;
    }

    if (!window.google?.accounts?.id) {
        container.innerHTML =
            '<p class="google-note">No se pudo cargar el acceso de Google. Recarga la página.</p>';
        return;
    }

    window.google.accounts.id.initialize({
        client_id: clientId,
        callback: window.handleGoogleCredential
    });

    window.google.accounts.id.renderButton(container, {
        theme: "outline",
        size: "large",
        shape: "pill",
        text: "continue_with",
        width: 280
    });
}

// ======================================
// MOSTRAR IMAGEN
// ======================================

function showImage(file) {
    if (!file || !file.type.startsWith("image/")) return;

    const reader = new FileReader();

    reader.onload = (event) => {
        previewImage.src = event.target.result;
        fileName.textContent = file.name;
        preview.hidden = false;
    };

    reader.readAsDataURL(file);
}

// MENSAJES DE ERROR
function showError(message) {
    errorMessage.textContent = message;
    errorMessage.hidden = false;
}

function hideError() {
    errorMessage.textContent = "";
    errorMessage.hidden = true;
}

// ======================================
// IDENTIFICAR INSECTO
// ======================================

async function identifyImage(file) {
    if (analyzing) return;

    if (!getToken()) {
        showError("Inicia sesión para identificar un insecto.");
        return;
    }

    if (!file || !file.type.startsWith("image/")) {
        showError("Selecciona una imagen válida.");
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        showError("La imagen supera el límite de 5 MB.");
        return;
    }

    analyzing = true;

    hideError();
    identificationResult.hidden = true;
    loadingMessage.hidden = false;
    currentInsectInfo = "";

    try {
        const formData = new FormData();
        formData.append("image", file);

        const response = await apiFetch(
            `${API_URL}/api/identify`,
            {
                method: "POST",
                body: formData
            }
        );

        const result = await response.json();

        if (!response.ok || result.estado !== "correcto") {
            throw new Error(
                result.mensaje ||
                result.error ||
                "No se pudo analizar la imagen."
            );
        }

        currentInsectInfo = result.resultado;

        renderResult(result.resultado);

        identificationResult.hidden = false;

        resetChat();

        await loadHistory();

        identificationResult.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

    } catch (error) {
        console.error("Error al identificar:", error);

        showError(
            error.message || "No se pudo conectar con el servidor."
        );

    } finally {
        analyzing = false;
        loadingMessage.hidden = true;
    }
}

// ======================================
// MOSTRAR RESULTADO DE GEMINI
// ======================================

function renderResult(text) {
    resultContent.replaceChildren();

    const campos = [
        {
            clave: "Nombre común",
            variantes: ["Nombre común", "Nombre comun"],
            icono: "🐞",
            clase: "full-width"
        },
        {
            clave: "Nombre científico",
            variantes: ["Nombre científico", "Nombre cientifico"],
            icono: "🔬"
        },
        {
            clave: "Descripción",
            variantes: ["Descripción", "Descripcion"],
            icono: "📋"
        },
        {
            clave: "Relación con las plantas",
            variantes: ["Relación con las plantas", "Relacion con las plantas"],
            icono: "🌱"
        },
        {
            clave: "Beneficio o perjuicio",
            variantes: [
                "Beneficio o perjuicio",
                "¿Es beneficioso o perjudicial?",
                "Es beneficioso o perjudicial"
            ],
            icono: "⚖️"
        },
        {
            clave: "Nivel de riesgo",
            variantes: ["Nivel de riesgo", "Riesgo"],
            icono: "⚠️"
        },
        {
            clave: "Recomendaciones",
            variantes: ["Recomendaciones", "Recomendación"],
            icono: "💡",
            clase: "full-width"
        }
    ];

    const normalizar = valor =>
        valor
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[*_#]/g, "")
            .trim();

    const datos = {};
    campos.forEach(campo => {
        datos[campo.clave] = [];
    });

    let campoActual = "Descripción";

    String(text).split("\n").forEach(linea => {
        let limpia = linea.trim();

        if (!limpia) return;

        limpia = limpia.replace(/^[-•*]\s*/, "");

        const lineaNormalizada = normalizar(limpia);

        const encontrado = campos.find(campo =>
            campo.variantes.some(etiqueta => {
                const etiquetaNormalizada = normalizar(etiqueta);
                return lineaNormalizada.startsWith(etiquetaNormalizada + ":") ||
                       lineaNormalizada === etiquetaNormalizada;
            })
        );

        if (encontrado) {
            campoActual = encontrado.clave;

            const etiqueta = encontrado.variantes.find(nombre => {
                const nombreNormalizado = normalizar(nombre);
                return lineaNormalizada.startsWith(nombreNormalizado + ":") ||
                       lineaNormalizada === nombreNormalizado;
            });

            let contenido = limpia
                .replace(/^[*_#]+|[*_#]+$/g, "")
                .slice(etiqueta.length)
                .replace(/^[:\s-]+/, "")
                .trim();

            if (contenido) {
                datos[campoActual].push(contenido);
            }
        } else {
            datos[campoActual].push(limpia.replace(/[*_]/g, ""));
        }
    });

    campos.forEach(campo => {
        const contenido = datos[campo.clave].join("\n").trim();

        if (!contenido) return;

        const tarjeta = document.createElement("article");
        tarjeta.className = "result-card";

        if (campo.clase) {
            tarjeta.classList.add(campo.clase);
        }

        const contenidoNormalizado = normalizar(contenido);

        if (campo.clave === "Nivel de riesgo") {
            tarjeta.classList.add("risk-card");

            if (contenidoNormalizado.includes("alto")) {
                tarjeta.classList.add("risk-high");
            } else if (contenidoNormalizado.includes("medio")) {
                tarjeta.classList.add("risk-medium");
            } else {
                tarjeta.classList.add("risk-low");
            }
        }

        if (campo.clave === "Beneficio o perjuicio") {
            if (
                contenidoNormalizado.includes("beneficioso") ||
                contenidoNormalizado.includes("beneficia")
            ) {
                tarjeta.classList.add("benefit-card");
            } else if (
                contenidoNormalizado.includes("perjudicial") ||
                contenidoNormalizado.includes("danino") ||
                contenidoNormalizado.includes("plaga")
            ) {
                tarjeta.classList.add("harm-card");
            }
        }

        const titulo = document.createElement("h3");
        titulo.textContent = `${campo.icono} ${campo.clave}`;

        const parrafo = document.createElement("p");
        parrafo.textContent = contenido;

        tarjeta.appendChild(titulo);
        tarjeta.appendChild(parrafo);

        resultContent.appendChild(tarjeta);
    });
}


// ======================================
// CONSEJOS PARA FOTOGRAFIAR
// ======================================

document.getElementById("tipsButton").addEventListener("click", () => {
    const tips = document.getElementById("tips");

    tips.hidden = !tips.hidden;

    document.getElementById("tipsButton").textContent =
        tips.hidden
            ? "Consejos para la foto"
            : "Ocultar consejos";
});

// ======================================
// SELECCIONAR IMAGEN
// ======================================

input.addEventListener("change", event => {
    const file = event.target.files[0];

    if (!file) return;

    showImage(file);
    identifyImage(file);
});

// ELIMINAR IMAGEN
document.getElementById("removeImage").addEventListener("click", () => {
    if (analyzing) return;

    input.value = "";
    previewImage.removeAttribute("src");
    preview.hidden = true;
    fileName.textContent = "";

    hideError();
});

// ======================================
// ARRASTRAR Y SOLTAR IMAGENES
// ======================================

["dragenter", "dragover"].forEach(eventName => {
    dropArea.addEventListener(eventName, event => {
        event.preventDefault();
        dropArea.classList.add("dragover");
    });
});

["dragleave", "drop"].forEach(eventName => {
    dropArea.addEventListener(eventName, event => {
        event.preventDefault();
        dropArea.classList.remove("dragover");
    });
});

dropArea.addEventListener("drop", event => {
    const file = event.dataTransfer.files[0];

    if (!file) return;

    input.value = "";
    showImage(file);
    identifyImage(file);
});

// ======================================
// HISTORIAL INDIVIDUAL
// ======================================

async function loadHistory() {
    if (!getToken()) return;

    historyList.innerHTML =
        '<p class="history-loading">Cargando historial...</p>';

    try {
        const response = await apiFetch(`${API_URL}/api/history`);
        const data = await response.json();

        if (!response.ok || data.estado !== "correcto") {
            throw new Error(
                data.mensaje || "No se pudo cargar el historial."
            );
        }

        historyList.replaceChildren();

        historyCount.textContent =
            `${data.total} ${data.total === 1 ? "registro" : "registros"}`;

        if (!data.historial || data.historial.length === 0) {
            historyList.innerHTML =
                '<p class="history-loading">Todavía no tienes identificaciones.</p>';
            return;
        }

        data.historial.forEach(item => {
            const button = document.createElement("button");

            button.type = "button";
            button.className = "history-item";

            const info = document.createElement("div");
            info.className = "history-info";

            const name = document.createElement("strong");
            name.textContent =
                item.nombre_archivo || "Imagen sin nombre";

            const date = document.createElement("small");

            date.textContent = new Date(item.fecha).toLocaleString(
                "es-CO",
                {
                    dateStyle: "medium",
                    timeStyle: "short"
                }
            );

            info.append(name, date);

            const arrow = document.createElement("span");
            arrow.textContent = "↗";

            button.append(info, arrow);

            button.addEventListener("click", () => {
                loadHistoryDetail(item.id_identificacion);
            });

            historyList.appendChild(button);
        });

    } catch (error) {
        console.error("Error al cargar historial:", error);

        historyList.innerHTML =
            '<p class="history-loading">No se pudo cargar el historial. Intenta nuevamente.</p>';
    }
}

// ======================================
// RECUPERAR IDENTIFICACION ANTERIOR
// ======================================

async function loadHistoryDetail(id) {
    try {
        identificationResult.hidden = true;
        loadingMessage.hidden = false;

        hideError();

        const response = await apiFetch(
            `${API_URL}/api/history/${id}`
        );

        const data = await response.json();

        if (!response.ok || data.estado !== "correcto") {
            throw new Error(
                data.mensaje ||
                "No se pudo recuperar esta identificación."
            );
        }

        currentInsectInfo = data.identificacion.resultado;

        renderResult(currentInsectInfo);

        identificationResult.hidden = false;

        resetChat();

        identificationResult.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

    } catch (error) {
        console.error("Error al recuperar historial:", error);
        showError(error.message);

    } finally {
        loadingMessage.hidden = true;
    }
}

// ======================================
// CHAT
// ======================================


function addChatMessage(message, sender) {
    if (sender === "assistant") {
        const card = document.createElement("article");
        card.className = "chat-answer-card";

        const header = document.createElement("div");
        header.className = "chat-answer-header";

        const icon = document.createElement("span");
        icon.className = "chat-answer-icon";
        icon.textContent = "✦";

        const title = document.createElement("strong");
        title.textContent = "Respuesta de Grass on Bugs";

        const content = document.createElement("div");
        content.className = "chat-answer-content";

        header.append(icon, title);
        card.append(header, content);

        const lines = String(message).replace(/\r/g, "").split("\n");
        let paragraph = [];
        let list = null;

        const cleanText = value => value
            .replace(/^#{1,6}\s*/, "")
            .replace(/\*\*(.*?)\*\*/g, "$1")
            .replace(/\*(.*?)\*/g, "$1")
            .replace(/__(.*?)__/g, "$1")
            .replace(/_(.*?)_/g, "$1")
            .trim();

        const flushParagraph = () => {
            if (!paragraph.length) return;
            const p = document.createElement("p");
            p.textContent = paragraph.join(" ");
            content.appendChild(p);
            paragraph = [];
        };

        const closeList = () => {
            if (list) {
                content.appendChild(list);
                list = null;
            }
        };

        lines.forEach(line => {
            const trimmed = line.trim();

            if (!trimmed) {
                flushParagraph();
                closeList();
                return;
            }

            if (/^[-•*]\s+/.test(trimmed)) {
                flushParagraph();
                if (!list) list = document.createElement("ul");

                const item = document.createElement("li");
                item.textContent = cleanText(
                    trimmed.replace(/^[-•*]\s+/, "")
                );

                list.appendChild(item);
                return;
            }

            closeList();

            if (/^#{1,6}\s+/.test(trimmed)) {
                flushParagraph();

                const heading = document.createElement("h4");
                heading.textContent = cleanText(trimmed);
                content.appendChild(heading);
            } else {
                paragraph.push(cleanText(trimmed));
            }
        });

        flushParagraph();
        closeList();

        if (!content.childElementCount) {
            const p = document.createElement("p");
            p.textContent = String(message);
            content.appendChild(p);
        }

        chatMessages.appendChild(card);

    } else {
        const bubble = document.createElement("div");
        bubble.className = "chat-bubble user";
        bubble.textContent = message;
        chatMessages.appendChild(bubble);
    }

    chatMessages.scrollTop = chatMessages.scrollHeight;
}
function resetChat() {
    chatMessages.replaceChildren();

    addChatMessage(
        "¡Hola! 🐛 Ya conozco la información de este insecto. ¿Qué te gustaría saber?",
        "assistant"
    );

    questionInput.value = "";
    questionStatus.textContent = "";
}

// ======================================
// HACER PREGUNTAS A GEMINI
// ======================================

questionForm.addEventListener("submit", async event => {
    event.preventDefault();

    const question = questionInput.value.trim();

    if (!question || !currentInsectInfo) return;

    addChatMessage(question, "user");

    questionInput.value = "";
    questionInput.disabled = true;
    sendQuestion.disabled = true;

    questionStatus.textContent =
        "Gemini está preparando una respuesta...";

    try {
        const response = await apiFetch(
            `${API_URL}/api/ask`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    question,
                    insectInfo: currentInsectInfo
                })
            }
        );

        const data = await response.json();

        if (!response.ok || data.estado !== "correcto") {
            throw new Error(
                data.mensaje || "No se pudo obtener una respuesta."
            );
        }

        addChatMessage(data.respuesta, "assistant");

        questionStatus.textContent = "";

    } catch (error) {
        console.error("Error en el chat:", error);
        questionStatus.textContent = error.message;

    } finally {
        questionInput.disabled = false;
        sendQuestion.disabled = false;
        questionInput.focus();
    }
});

// ======================================
// NUEVO ANALISIS
// ======================================

document.getElementById("newAnalysis").addEventListener("click", () => {
    input.value = "";

    previewImage.removeAttribute("src");
    preview.hidden = true;
    identificationResult.hidden = true;
    loadingMessage.hidden = true;

    fileName.textContent = "";
    currentInsectInfo = "";

    hideError();

    document.getElementById("escanear").scrollIntoView({
        behavior: "smooth"
    });
});

// ======================================
// INICIAR
// ======================================

initializeAuth();

window.addEventListener("load", initializeGoogleButton);
