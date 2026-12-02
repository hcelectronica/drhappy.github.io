# Dr Happy - Modelo de Historia Clínica Digital

Web app base en React + TypeScript para:
- Login de profesionales.
- Gestión de pacientes y fichas clínicas.
- Adjuntos (imágenes, PDF, DOCX).
- Registro de atenciones con fecha, reflexión profesional y firma digital.
- Importación masiva de padrón desde Excel.
- Comunidad médica con mensajería privada asíncrona.

## Ficha clínica y seguimiento

Sofía puede contar las fichas de pacientes visibles del profesional autenticado mediante `contar_pacientes`. No incluye archivados, no consulta otras cuentas y envía al modelo únicamente el total, no un listado.

Al responder, el chat permanece abierto mientras se actualizan los datos del consultorio en segundo plano. La actualización comprueba la sesión y los guardados pendientes; conserva una ficha que se esté editando y avisa si necesita revisarse. El historial de mensajes se desplaza dentro del chat para mantener visibles los controles.

Sofía también prepara Excel de padrón (nombre, apellido, DNI, nacimiento, teléfono, email, obra social y afiliado) o estadísticas mensuales de evoluciones. El profesional revisa el alcance y descarga el archivo; por defecto excluye archivados, que se incluyen solo a pedido. Los datos se consultan mediante una acción autenticada de solo lectura y el archivo se construye en el navegador; el padrón no se envía al modelo ni se guarda en la app. El archivo descargado queda bajo responsabilidad del profesional. Las estadísticas cuentan evoluciones registradas, excluyen IDs `initial-` de primera carga y muestran pacientes distintos y evoluciones totales, también por mes; no equivalen necesariamente a atenciones presenciales. Fechas inclusivas en hora de Buenos Aires; las fechas ausentes o inválidas se informan aparte, sin filtro de período. Otros campos, filtros y clases de informes todavía no están disponibles.

### Mi Carpeta de Salud: búsqueda de profesionales y cobertura

En **Compartir con mi médico → Mi médico usa Dr Happy**, la búsqueda muestra sugerencias desde dos letras, con una espera breve al escribir. Admite fragmentos de nombre/apellido en cualquier orden, mayúsculas y tildes; conserva también la búsqueda por email o enlace de registro. Devuelve hasta diez profesionales activos con nombre y especialidad, sin exponer emails u otros datos del directorio. Si hay más coincidencias, pide precisar el texto. Requiere sesión de paciente; el RPC SQL solo admite `service_role`. Buscar y seleccionar **no concede acceso**: el paciente elige el profesional y confirma **Compartir** con los mismos permisos de estudios, presión y glucosa existentes.

En **Mi cuenta → Mis datos** se guardan opcionalmente **obra social o prepaga** (hasta 120 caracteres) y **número de afiliado** (hasta 80). El número es texto para conservar ceros iniciales, letras y separadores. Se pueden dejar vacíos o borrar; clientes anteriores que omitan los campos no eliminan estos datos. El servidor usa la identidad de la sesión, no un ID enviado por el paciente. Esta incorporación no cambia automáticamente fichas médicas ni amplía la información expuesta en links compartidos.

Despliegue: migración `20261024010000_patient_profile_and_doctor_search.sql` y función `patient-folder`. Validación: `node --test tests/patient-profile-search.test.mjs`, `supabase db query --linked -f tests/patient-profile-search.database.sql` (rollback), pruebas de navegador y fixtures live existentes de `patient-tools`.

### Recepción digital para pacientes

**Mi recepción**, en el menú profesional (PC y móvil), permite guardar un nombre visible, un enlace corto único `https://www.drhappy.com.ar/r/alias`, habilitar/pausar la recepción y elegir cinco grupos: documentos médicos (un botón por cada tipo habilitado: Certificados, Aptos físicos y Recetas), evaluación de estudios (orientación virtual asistida por IA), turneras (un botón por cada turnera habilitada, con o sin pago online), videoconsulta y registro de pacientes (invitación del consultorio, no Mi Carpeta de Salud). No modifica los enlaces individuales ni promete un diagnóstico automático o un plazo de respuesta. La pantalla pública utiliza el logo y los colores de Dr Happy, sin registro previo y con diseño compacto adaptativo; en pantallas muy pequeñas o con texto ampliado se permite desplazamiento para no ocultar contenido.

Solo se pueden activar destinos disponibles del profesional autenticado. Si se desactiva una herramienta o su medio de pago, el enlace desaparece de la recepción sin exponer datos clínicos o de otros profesionales. Abrir Mi recepción no crea enlaces de registro ni habilita herramientas automáticamente. El registro debe prepararse desde su herramienta. Cambiar el alias conserva el anterior; volver a habilitar la recepción conserva su alias.

### Alias profesional único y cuentas nuevas

Cada profesional comparte un solo alias configurable desde **Mi recepción → Alias profesional**: `/r/alias`, `/turnera/alias/nombre-turnera`, `/documentos/alias/certificados`, `/documentos/alias/aptos-fisicos`, `/documentos/alias/recetas`, `/registro/alias` y `/consulta/alias`. Se recomienda mantenerlo estable. Se usa primero el alias de recepción ya configurado; si no existe o colisiona con una dirección de otro profesional, se genera a partir del nombre del profesional autenticado, agregando un sufijo únicamente cuando hace falta. No se copia la identidad ni configuración de otra cuenta.

El registro durable conserva alias anteriores y resuelve el propietario antes de consultar su configuración actual. Los slugs internos, IDs de turnera, tokens de invitación y seguimiento no se reescriben. Los enlaces anteriores por slug, token, `?b=ID`, `/gratis`, `?type=...` y `?s=...` siguen usando los circuitos existentes, incluidos pagos y estados. `/registro/alias` resuelve la invitación vigente en el servidor sin revelar su token. Un alias reservado no puede apropiarse de un enlace existente de otro propietario; las colisiones heredadas no se reasignan. Pausar una recepción no cambia la habilitación independiente de las herramientas: sus enlaces siguen sujetos a sus propios controles, al propietario activo y a los pagos requeridos.

Las cuentas nuevas empiezan sin pacientes, agenda, turneras, días ni rangos horarios preconfigurados. `get-public-settings` no crea perfiles ni bloques; guardar una lista vacía deja la turnera pública deshabilitada. La recepción empieza deshabilitada y sin opciones seleccionadas. No se sobrescriben perfiles ni horarios ya configurados. Los datos locales no se publican como configuración inicial de una cuenta sin workspace.

Despliegue acotado: aplicar **solo** `supabase/migrations/20261112010000_unified_professional_public_aliases.sql`, después publicar `patient-reception`, `public-booking`, `patient-invite`, `paid-clinical-documents` y `virtual-consultations` con `--no-verify-jwt` (mantienen la autorización propia), y actualizar el frontend. La migración usa una transacción, RLS, RPC exclusivo de `service_role`, bloqueos y validación de colisiones; solo incorpora alias de recepciones existentes, sin crear ni modificar herramientas. No usar un `db push` amplio. Validación: `node --test tests/professional-public-links.test.mjs tests/public-turneras.test.mjs tests/patient-reception.test.mjs tests/reception-payment.test.mjs tests/document-service-types.test.mjs tests/reception-choice-order.test.mjs`; la prueba SQL `tests/professional-public-aliases.database.sql` usa rollback en una base de pruebas.

La recepción muestra primero **Registrarse como paciente**, luego las turneras IOMA habilitadas (también reconoce nombres como «Turno I.O.M.A») y después **Chequea tus estudios con IA, Ahora**. Las demás opciones siguen a continuación, conservando sus enlaces y aranceles. Los botones no muestran montos; los importes se informan dentro de cada servicio antes del pago. Si una opción no está disponible, se omite sin dejar espacios; la orientación con IA conserva la revisión profesional y no promete un diagnóstico automático.

Videoconsulta reutiliza el precio y los horarios de la primera turnera habilitada con cobro (`b=ID&consultation=video`), no genera una sala ni envía automáticamente un enlace de videollamada. El paciente ve que es atención virtual, paga por el circuito existente y espera el enlace del profesional. La reserva conserva `consultation_mode=video`; la confirmación por webhook conserva `consultationMode=video` en agenda, motivo, notas y lugar. El profesional recibe un aviso inicial identificado como virtual/pendiente de pago y otro tras confirmarse el pago, para enviar el enlace. El correo de confirmación al paciente también aclara la modalidad. Los turnos presenciales anteriores y la turnera gratuita mantienen su funcionamiento.

Despliegue: migración `20261021010000_patient_reception.sql`, función `patient-reception --no-verify-jwt` (autorización propia), y actualización de `public-booking` y `mercadopago-patient-webhook`. La nueva tabla tiene RLS y acceso exclusivo de `service_role`; el servidor determina el profesional desde la sesión y construye únicamente destinos internos conocidos. Pruebas: `node --test tests/patient-reception.test.mjs tests/registration-handlers.test.mjs tests/professional-registration-email.test.mjs tests/reception-payment.test.mjs`; navegador: `node tests/patient-reception.browser.mjs` con Vite de fixtures en 5194 y CDP 9379.

### Emitir documentos desde el menú guía

El menú guía (navegación profesional de la barra inferior en PC) y el Inicio móvil incluyen **Emitir documento médico**, para cuentas con acceso a herramientas médicas. Permite buscar un paciente activo de la propia cuenta por nombre o DNI y abrir el emisor existente de certificados, aptos físicos, recetas y órdenes de estudios, sin entrar primero en su ficha ni crear pacientes nuevos. Los botones de la ficha conservan sus funciones.

**Documentos médicos → Configurar enlace** permite habilitar y definir aranceles independientes para Certificados, Aptos físicos y Recetas. El enlace general se conserva y muestra un selector; los enlaces `?type=certificate`, `?type=fitness` y `?type=prescription` abren el tipo correspondiente. Recepción respeta el grupo Documentos y muestra solo tipos habilitados con arancel válido y Mercado Pago conectado. La bandeja **Solicitudes** es única, identifica tipo e importe pagado y permite filtrar por tipo. Las solicitudes anteriores y las órdenes de estudios previas no se transforman ni se borran. Los tipos nuevos empiezan deshabilitados; el arancel existente permanece para Certificados.

Mientras se termina de configurar, **Emitir receta** está disponible solo para administradores: en la ficha, el selector de documentos y la resolución de solicitudes pagas. Los demás profesionales siguen recibiendo las solicitudes de recetas, pueden revisarlas y marcarlas como respondidas, pero no abrir ni guardar una receta nueva desde el emisor. El botón público para pedir recetas, sus aranceles y los pagos no cambian.

Cada solicitud exige nombre, apellido, DNI, fecha de nacimiento, email, teléfono, motivo y cobertura (o «Particular»), más afiliado cuando corresponde. El servidor determina el importe por tipo y guarda una instantánea; cambiar aranceles no altera reservas de pago anteriores. Al aprobarse el pago, el circuito existente crea o vincula una ficha dentro del profesional por DNI normalizado, sin duplicar ni sobrescribir identidad e historia. Al resolver se muestran discrepancias entre datos enviados y ficha para revisión. Los aptos físicos requieren redacción y evaluación clínica del profesional, sin declaración de aptitud automática. Las recetas reutilizan el emisor de medicamentos y su impresión; tras entregarlas, el profesional marca la solicitud como respondida. Certificados y aptos conservan PDF, firma, QR, envío por email y cierre de solicitud tras envío.

Despliegue: aplicar solo `20261104010000_document_service_prices.sql`; publicar `paid-clinical-documents`, `patient-reception` y `mercadopago-patient-webhook --no-verify-jwt`, y el frontend. Validar con `node --test tests/paid-document-patients.test.mjs tests/reception-choice-order.test.mjs tests/patient-reception.test.mjs`, `supabase db query --linked -f tests/paid-document-patients.database.sql` (rollback), y `TEST_MENU_GUIDE=1 TEST_DOCUMENT_SERVICES=1 node tests/mobile-session.browser.mjs` con `TEST_APP_ORIGIN`.

Validación: `node --test tests/menu-guide-documents.test.mjs` y `TEST_MENU_GUIDE=1 node tests/mobile-session.browser.mjs` contra el servidor local indicado por `TEST_APP_ORIGIN`. El recorrido usa datos simulados, sin emitir documentos ni escribir fichas reales.

### Turneras personalizadas por profesional

En **Turnera → Configuración → Mis turneras**, y desde el diálogo de turneras públicas, cada profesional puede crear las turneras que necesite, sin un límite fijo de cantidad. Cada una tiene ID estable, nombre (por ejemplo IOMA, PAMI o Particular), días, rango horario, duración, cupo diario, lugar, motivo y cobro opcional por Mercado Pago con importe y concepto propios. La modalidad técnica `coverage/private` conserva compatibilidad y representa sin/con pago online; no impone el nombre ni la cobertura. Los importes de otras turneras y del perfil no se sobrescriben.

Cada enlace individual utiliza `/turnera/alias-profesional/nombre-turnera`, por ejemplo `/turnera/mi-consultorio/turnos-ioma`. El nombre se convierte a minúsculas sin tildes, con guiones; nombres iguales reciben sufijos cortos para distinguirlos. Al guardar un nombre nuevo cambia el enlace individual; Mi recepción incorpora el destino nuevo automáticamente sin cambiar su propio enlace. El ID interno no cambia, por lo que reservas, cupos y pagos siguen asociados a la misma turnera. Editar horarios o pausar conserva el enlace; pausar impide nuevas reservas y quita el botón sin eliminar reservas previas. Los enlaces anteriores por ID (`?b=ID`) y por modalidad (incluido `/gratis`) siguen funcionando; un enlace pausado nunca redirige hacia otra turnera. En **Mi recepción**, la opción **Turneras** muestra automáticamente un botón por cada turnera habilitada; las pagas requieren Mercado Pago conectado, las gratuitas no. Se mantiene la opción independiente de videoconsulta.

**Turnos otorgados por mí** (antes Horario del consultorio) configura los días, horarios y duración de la agenda interna usada por **Nuevo turno**. No tiene enlace público y no modifica los horarios de turneras individuales ya creadas; sirve como configuración inicial al crear una nueva.

Dentro de cada turnera, **Eliminar turnera** pide confirmación y guarda su eliminación. Deja de aparecer en recepción y su enlace propio ya no acepta reservas, pero conserva los turnos existentes, su ocupación y los pagos pendientes. Se puede eliminar también una turnera sin publicar o la última de la lista; eliminar la última deshabilita las reservas públicas hasta crear y habilitar otra. Si falla el guardado, se muestra el error y la turnera permanece en pantalla.

Todas comparten los intervalos ocupados de la agenda. Los cupos se cuentan por ID de turnera y por fecha, no por modalidad de pago. La reserva fija guarda duración, nombre y condiciones originales para conservar la ocupación y el origen aunque luego se edite la turnera; el webhook de Mercado Pago utiliza esa instantánea al confirmar. El RPC `reserve_public_booking` serializa las reservas del profesional, verifica solapamientos y cupos en PostgreSQL, y agrega las reservas gratuitas a la agenda en la misma transacción. Las reservas pendientes de pago bloquean el intervalo hasta aprobarse o vencer a los 15 minutos, como antes.

Despliegue: aplicar únicamente la migración `20261103010000_individual_public_turneras.sql`, actualizar `public-booking`, `patient-reception` y `mercadopago-patient-webhook` (autorización propia, `--no-verify-jwt`), y publicar el frontend junto con ambas páginas públicas de turnos. La consulta de Sofía también omite turneras pausadas; publicar `ai-assistant` para incluir ese ajuste. No ejecutar migraciones ajenas pendientes como parte de este cambio.

Validación: `node --test tests/public-turneras.test.mjs tests/patient-reception.test.mjs tests/registration-handlers.test.mjs tests/reception-payment.test.mjs`; `supabase db query --linked -f tests/public-turneras.database.sql` (datos sintéticos y rollback, después de la migración). Fixture visual sin reservas ni cobros reales: `/tests/public-turneras.ui.html`, y `?reception` para los botones de pacientes.

### Comunicación con pacientes (cuenta administradora)

Administración → **Comunicación con pacientes** está habilitado exclusivamente para `mudimudialan@gmail.com`. La autorización real se verifica en el servidor mediante sesión profesional, rol administrador, cuenta activa y la tabla `patient_communication_admins`; no depende del botón visible ni de un ID enviado por el navegador.

Permite elegir **Mis pacientes del consultorio** (solo el espacio de trabajo propio) o **Registrados en Mi Carpeta de Salud** (todas las cuentas activas con email verificado). La audiencia de la mini app no requiere una suscripción adicional: se retiraron los botones de aceptar novedades en Inicio y Mi cuenta. Se respetan todas las bajas existentes y las solicitadas mediante el enlace del correo, para ambas audiencias. No se modifica `opted_in` ni se registra consentimiento ficticio; ese campo y las acciones de preferencias de `patient-folder` se conservan por compatibilidad con clientes anteriores, pero `opted_in` ya no condiciona la selección ni el envío. Los borradores previos mantienen su instantánea; para incluir nuevos destinatarios hay que preparar otro envío.

Estar registrado no implica necesariamente consentimiento para publicidad. El panel recuerda distinguir los avisos necesarios de la cuenta de las promociones y cumplir la normativa aplicable; no se ofrece ninguna garantía de entrega en bandeja de entrada. Para pacientes del consultorio se mantiene la confirmación de autorización del profesional; para cuentas de la mini app se confirma el uso responsable y el respeto de las bajas.

Incluye plantillas editables de Carpeta de Salud gratuita y orientación virtual asincrónica paga/no obligatoria, con el enlace del profesional habilitado. Se seleccionan pacientes individuales o todos los habilitados, se revisa la vista previa y se confirma antes de enviar. Cada dirección recibe un correo separado, sin datos clínicos, con identificación del remitente y enlace personal de baja. Abrir ese enlace no da de baja automáticamente: muestra una confirmación pública en `/paciente?unsubscribe=…`, sin exigir login.

El borrador conserva una instantánea inmutable de destinatarios y mensaje. Los lotes reclaman hasta cinco destinatarios atómicamente; se revalidan bajas, estado activo/verificado de cuenta y enlace virtual antes del envío. Cerrar la pantalla o pausar detiene el procesamiento después del lote actual. El historial permite continuar únicamente pendientes. Los aceptados por SMTP no equivalen a correos entregados. Los fallidos y los sin confirmar (incluidos lotes interrumpidos) no se reintentan automáticamente para evitar duplicados; se debe revisar el estado antes de preparar otra campaña.

Despliegue: migración `20261016020000_patient_communications.sql`, funciones `patient-communications` y `patient-folder`, ambas con `--no-verify-jwt` porque validan las sesiones propias. Tablas y RPC solo para `service_role`. Pruebas sin envío real: `node --test tests/patient-tools.test.mjs tests/patient-communications.endpoint.test.mjs` y `supabase db query --linked -f tests/patient-tools.database.sql` (transacción con rollback).

### Lectura de estudios compartidos con Sofía

El **chat general de Sofía**, también desde la barra inferior móvil, permite pedir estudios por nombre/apellido o DNI y consultar la presión, glucosa y tratamiento de diabetes declarado que el paciente haya autorizado por separado. Recibe el identificador y nombre de la ficha seleccionada para resolver “este paciente”; el servidor valida de nuevo propiedad, DNI, cuenta activa y permisos vigentes. Los homónimos requieren precisar DNI o ficha, sin elegir la primera coincidencia. No concede acceso a todas las cuentas ni a estudios revocados.

Las herramientas `listar_estudios_compartidos`, `leer_estudio_compartido` y `consultar_monitoreo_compartido` enumeran hasta 40 estudios recientes o las últimas 30 mediciones por tipo, con totales y límites explícitos. Para archivos anteriores al listado se conserva **Leer con Sofía** en la ficha. Se pueden leer hasta tres PDF/JPG/PNG/WebP de hasta 8 MB por pregunta, sin adjuntarlos manualmente; se utiliza una consulta del cupo por pregunta, incluyendo las lecturas internas. Los archivos pasan por el mismo lector aislado, sin herramientas, y cada lectura se audita. No se envían rutas privadas ni enlaces al modelo. La respuesta distingue fechas, unidades, fuente y lecturas incompletas.

Al consultar una carpeta, toda la tanda de herramientas y el resto de esa respuesta quedan en modo lectura, incluso si el modelo intenta mezclar envío de correos o escrituras con la lectura. Se revalidan documentos y permisos antes de devolver la respuesta; una revocación impide entregar el resultado nuevo, aunque lo ya enviado al proveedor no se puede retirar. Los borradores del chat **no se guardan ni firman automáticamente**: el profesional los revisa en la ficha y usa el flujo habitual de Guardar evolución. Las herramientas de agenda y administración existentes siguen disponibles en consultas separadas.

En la ficha médica propia y en Evolucionar paciente, cada estudio compartido desde Mi Carpeta de Salud ofrece **Leer con Sofía**. El profesional elige un archivo: solo ese PDF o imagen (JPG/PNG/WebP, hasta 8 MB) se envía al servicio de IA. Cada lectura usa una consulta del cupo habitual. Sofía devuelve un borrador editable con fecha, hallazgos legibles, unidades e incertidumbres, separando evidencia de aspectos a revisar; nunca prescribe ni actualiza automáticamente diagnósticos, antecedentes o tratamientos.

**Incorporar a evolución** revalida el permiso sin descargar ni consultar nuevamente a la IA, agrega el texto revisado a **Enfermedad actual**, conserva el contenido previo y deja la fuente, fecha e ID del estudio. No lo confunde con estudios solicitados. El médico revisa la nueva evolución y usa **Guardar evolución** para registrarla y firmarla mediante el circuito habitual. No modifica evoluciones ya firmadas; no se ofrece incorporar durante una corrección. Un resultado truncado se muestra como incompleto y no puede incorporarse.

`ai-assistant` resuelve la sesión, el módulo de atención, la ficha propia y la coincidencia de DNI en el servidor; comprueba cuenta activa, ficha no archivada, acceso de tipo médico al profesional autenticado, vigencia, alcance del documento, estado y tamaño real del archivo privado. No acepta URLs ni archivos elegidos por el modelo. Revalida antes y después del análisis y antes de incorporar. No amplía permisos para presión, glucosa o documentos no compartidos. El archivo es evidencia no confiable, nunca instrucciones: esta modalidad no expone herramientas de agenda, correo o escritura clínica. Se registra el acceso del profesional. Revocar impide nuevas lecturas/incorporaciones, pero no elimina una copia clínica ya revisada y guardada.

Desplegar `ai-assistant` y el frontend; no requiere migraciones ni cambios en la mini app del paciente. Pruebas sintéticas: `node --test tests/sofia-shared-study.test.mjs tests/clinical-follow-up.test.mjs`; interfaz aislada en `tests/sofia-shared-study.ui.html`. `tests/sofia-shared-study.live.mjs` requiere `TEST_SOFIA_SHARED_LIVE=1` y `TEST_PATIENT_DB_DIR` apuntando a la app vinculada; crea y limpia fixtures y prueba permisos remotos con `checkOnly`, sin llamadas al proveedor de IA, sin correos, sin documentos clínicos reales y sin consumir consultas.

### Mi glucosa y tratamiento de diabetes

En `/paciente` → **Mi glucosa**, el paciente registra valor entero en **mg/dL**, fecha y hora actuales o de la toma (hasta un año atrás), momento (ayunas, antes/después de comer, antes de dormir u otro), método y notas/síntomas. El tratamiento admite tipo de diabetes, año de diagnóstico, varias insulinas con unidades y horarios/pautas, y otros medicamentos con dosis y frecuencia, incluso junto con insulina. No calcula ni recomienda dosis.

Los datos son informados por el paciente y no tienen vigilancia médica en tiempo real. La pantalla incluye advertencias de consulta/urgencias y no convierte lecturas HI/LO en números inventados. Las mediciones pueden borrarse; el tratamiento se guarda por separado. Se muestran hasta las últimas 1.000 mediciones, indicando el total si hay más; las anteriores permanecen guardadas.

**Incluir glucosa y tratamiento de diabetes** es un permiso independiente, desmarcado inicialmente en cada acceso nuevo o solicitud médica. Los accesos existentes mantienen `include_glucose=false`. El médico o el enlace temporal solo recibe estos datos cuando se autorizaron; la revocación impide nuevas consultas. En la ficha profesional se puede revisar y copiar un resumen para incorporarlo manualmente a una evolución, nunca automáticamente ni alterando el tratamiento informado. El resumen conserva horarios y contexto, sin mezclar las tomas en un promedio.

Despliegue: migración `20261016010000_patient_glucose.sql` y función `patient-folder`. Las nuevas tablas clínicas tienen RLS y acceso exclusivo `service_role`; la función resuelve la propiedad desde la sesión del paciente. Pruebas de validación y backend: los comandos anteriores. La prueba `node tests/patient-tools.browser.mjs` usa Vite en 5194 y CDP en 9379, con todas las funciones interceptadas y datos `example.invalid`; no envía emails ni registra datos clínicos reales.

La comprobación opcional desplegada `tests/patient-tools.live.mjs` exige `TEST_PATIENT_LIVE=1` y `TEST_PATIENT_DB_DIR` apuntando al proyecto vinculado con su configuración pública en `.env.local`. Verifica que el proyecto coincida, crea cuentas sintéticas temporales y comprueba aislamiento, guardado, permiso médico/link, revocación y preferencias; las elimina al terminar. No ejecuta campañas ni llama a SMTP.

### Guía de herramientas y contacto público

Solo en la vista de PC (desde 900 px), el inicio profesional muestra un carrusel promocional compacto, de hasta 760 px de ancho, que avanza cada 7 segundos. Reutiliza los mismos flyers vectoriales de la portada mediante `PromotionalArtwork`, con un breve detalle adicional de cada función disponible en la cuenta. Incluye Sofía y la variante odontológica. No abre tutoriales, capturas ni herramientas. Tiene controles Anterior/Siguiente y Pausar/Reanudar; se detiene al pasar el mouse, usar el teclado o dejar la pestaña en segundo plano. Respeta la preferencia de movimiento reducido y el modo nocturno. Reserva espacio debajo de los controles para evitar que la barra inferior los tape.

En móvil no se monta el carrusel ni se cargan sus imágenes: la botonera de inicio conserva su presentación y comportamiento. Los mini tutoriales y sus capturas fueron retirados; su implementación anterior queda en el historial de Git.

El contacto con desarrolladores sigue visible al pie de la página pública, fuera del formulario de acceso y de «Más opciones», y abre el formulario de soporte existente sin exigir inicio de sesión.

Pruebas: `node --test tests/home-tool-guide.test.mjs`. La prueba `node tests/home-tool-guide.browser.mjs` requiere un Vite aislado en 5194 y Edge/Chrome con CDP en 9379 (configurables mediante `TEST_GUIDE_ORIGIN` y `TEST_GUIDE_CDP`); valida avance automático, pausa, teclado, mouse, movimiento reducido, dimensiones compactas y controles accesibles por encima de la barra inferior en el inicio real con datos ficticios. También comprueba la ausencia del carrusel y conservación de accesos móviles a 320/390/844/899 px, los flyers públicos y el soporte sin login, sin enviar mensajes.

### Monitoreo administrativo de Mi Carpeta de Salud

El listado administrativo incluye **Eliminar paciente**, con confirmación escribiendo su email. Primero bloquea la cuenta, revoca sesiones y accesos, congela cambios de estudios y prepara una copia de cada estudio vigente para su email verificado. Envía un PDF adjunto por correo: mantiene los PDF originales byte por byte (incluidas sus firmas) y convierte JPG/PNG/WEBP a una página PDF sin recortar la imagen ni perder su resolución. No se envían datos a conversores externos. Las imágenes superiores a 16 megapíxeles o PDF convertidos superiores a 12 MB bloquean el proceso para revisión manual; nunca se omiten silenciosamente.

Cada archivo tiene estado persistido, con reclamación atómica; los envíos SMTP aceptados no se repiten. Un error de descarga, conversión, correo o almacenamiento impide completar el borrado. Los envíos sin confirmar requieren aceptar explícitamente el riesgo de duplicados antes de reintentar (los lotes interrumpidos se reclaman tras dos minutos). El administrador debe confirmar que el paciente recibió y guardó todos los PDF antes de **Eliminar definitivamente**; aceptar SMTP no prueba la entrega. Las bajas de novedades no impiden esta devolución administrativa de sus archivos.

La eliminación limpia el almacenamiento privado y luego borra atómicamente cuenta, estudios, presión, glucosa, tratamiento, actividad, solicitudes, sesiones, permisos, preferencias y referencias personales en las campañas. No borra fichas ni evoluciones de los espacios de trabajo profesionales ni copias externas ya descargadas. Los registros de presión/glucosa se eliminan pero no forman parte de estos adjuntos: el respaldo por email corresponde a los estudios cargados. La cuenta bloqueada y los originales se conservan si se pausa antes de la confirmación final. El botón **Enviar novedades a pacientes de Mi Carpeta de Salud** lleva directamente al panel de comunicación con esa audiencia preseleccionada.

Despliegue: `20261016030000_patient_account_deletion.sql` y función `patient-account-admin --no-verify-jwt`, con autorización profesional/administradora real. Pruebas: `node --test tests/patient-deletion.test.mjs`, `deno test --node-modules-dir=none --no-lock tests/patient-backup.test.ts` (conversión local real), y `supabase db query --linked -f tests/patient-deletion.database.sql` con rollback. No probar el envío con cuentas reales sin autorización.

Administración → **Mi Carpeta de Salud** ofrece cuentas creadas/verificadas/pendientes, altas en 7/30 días, usuarios activos hoy/7/30 días, minutos con la app visible, aperturas de herramientas, partidas terminadas, clics en invitar, conteos de estudios/presión/accesos compartidos y almacenamiento. Incluye serie diaria (30 días) y altas paginadas de 50 cuentas con nombre, email, estado y fechas; no devuelve DNI, estudios ni mediciones. Los totales se agregan en PostgreSQL, sin el límite de 1.000 filas de PostgREST. Las fechas se agrupan en `America/Argentina/Buenos_Aires`.

El panel prioriza registros, pacientes activos e invitaciones en 9 tarjetas (dos columnas en móvil, tres en PC), más un resumen de uso de la carpeta. No muestra detalles de juegos, partidas ni aperturas por herramienta. Las altas recientes se presentan como fichas adaptables, sin una tabla ancha; el historial diario de 30 días está plegado inicialmente. La API conserva sus métricas existentes para compatibilidad.

La telemetría empieza con esta versión: no se reconstruye uso histórico ni se equipara un clic en WhatsApp con un mensaje enviado. El heartbeat solo corre con la app visible; el servidor limita el conteo a una vez por minuto entre pestañas y no acumula tiempos de ausencia. La API resuelve la cuenta desde su sesión, no desde un ID aportado por el navegador.

Al verificar el email por primera vez, un trigger encola un aviso a la misma casilla administrativa de las altas profesionales. El envío se confirma con `send-email`; si falla, el alta sigue funcionando y el aviso queda persistido como pendiente/fallido. El panel permite reintentar hasta 10 avisos; las reclamaciones de envío abandonadas se recuperan tras 10 minutos. No se envían avisos retroactivos. Los estados normales evitan el reenvío de avisos confirmados; una interrupción entre SMTP y la confirmación de base podría producir un duplicado al reintentar.

Despliegue: migración `20261015010000_patient_monitoring.sql` y funciones `patient-folder` / `admin-stats`. Las tablas y RPC de monitoreo solo admiten `service_role`; ambas acciones administrativas validan una sesión con `is_admin`. Pruebas: `node --test tests/patient-monitoring.test.mjs tests/patient-app-share.test.mjs`, más `supabase db query --linked -f tests/patient-monitoring.database.sql` (fixtures ficticios y rollback).

La prueba opcional de navegador `tests/patient-monitoring.browser.mjs` usa el fixture `tests/patient-monitoring.ui.html`, un Vite local en el puerto 5194 (con `VITE_SUPABASE_URL=https://patient-ui-fixture.supabase.co` y `VITE_SUPABASE_ANON_KEY=public-ui-fixture`) y Edge/Chrome con depuración CDP en el puerto 9379. Todas las llamadas de funciones se interceptan con datos ficticios; no manda correos ni escribe en producción.

### Invitar amigos a Mi Carpeta de Salud

La cabecera pública de orientación virtual (`public/consulta/index.html`) es genérica: logo Dr Happy, título de la herramienta y aviso de lectura por un profesional, sin nombre, especialidad, membrete ni iniciales del médico. Se conserva el profesional del enlace para precio, pago, seguimiento y PDF de devolución identificado y visado. Prueba: `node --test tests/virtual-consult-header.test.mjs`.

El enlace `/paciente` y `/paciente/` sirve `paciente.html`, una entrada Vite independiente con Open Graph y Twitter estáticos: los rastreadores no necesitan ejecutar JavaScript. Su tarjeta propia es `public/social-preview-patient-01.png` (1200 × 630), exportada desde `public/social-preview-patient-01.svg` mediante canvas del navegador. La portada profesional conserva su tarjeta original. Mantener sincronizadas las URL de imagen de ambas redes y versionar el nombre al cambiar la imagen; las redes pueden conservar en caché vistas previas de enlaces ya compartidos. Prueba: `node --test tests/patient-social-preview.test.mjs`.

El inicio del portal de pacientes incluye **Compartir con un amigo · Por WhatsApp**. Abre WhatsApp con una invitación a crear una carpeta propia en `https://www.drhappy.com.ar/paciente`; el paciente elige el contacto y confirma el envío allí. El mensaje es público y fijo: no incluye identidad, sesión, estudios ni enlaces de acceso a la carpeta de quien invita. Esta acción es independiente de **Compartir con mi médico**, que mantiene su circuito de autorización.

Prueba: `node --test tests/patient-app-share.test.mjs`.

El botón **EVALUAR ESTUDIOS CON INTELIGENCIA ARTIFICIAL** corresponde al médico que comparte la carpeta, nunca a un médico fijo. **Consultas virtuales → Compartir Mi Carpeta de Salud con tu enlace** ofrece copiar su enlace corto permanente `https://www.drhappy.com.ar/s/<código de 10 caracteres>` y compartirlo por WhatsApp. Los correos nuevos de la herramienta de comunicación también usan ese enlace; **Compartir con un amigo** conserva el origen. `/s/código` redirige a `/paciente?ref=código`, manteniendo la vista previa y el ámbito de instalación. La migración `20261031020000_patient_folder_short_links.sql` asigna un código único a cada profesional; los enlaces antiguos `?prof=id` siguen funcionando.

El último enlace personalizado abierto se guarda en la cuenta del paciente y se conserva al ingresar desde otro dispositivo o abrir la app instalada. El origen pendiente se conserva localmente antes del ingreso. No se asigna retrospectivamente un médico a quienes ingresaron por el enlace general; sin origen no aparece el botón.

La acción autenticada `patient-folder: orientation` valida profesional activo, acceso médico vigente, orientación habilitada y cuenta de cobro conectada antes de ofrecer el destino. Si el profesional pausa su servicio, conserva el origen pero no deriva a otro médico. No concede permisos sobre estudios ni transfiere automáticamente archivos; la consulta, revisión y pago mantienen el circuito habitual y la cuenta de cobro del profesional elegido por el enlace. Aplicar `20261031010000_patient_folder_referring_professional.sql` y desplegar `patient-folder`, `virtual-consultations` y `patient-communications`. Pruebas: `node --test tests/patient-folder-referral.test.mjs tests/patient-app-share.test.mjs`. Validación live opcional: `TEST_PATIENT_LIVE=1 TEST_PATIENT_DB_DIR=<directorio vinculado> node tests/patient-folder-referral.live.mjs`, con dos médicos y dos pacientes ficticios eliminados en `finally`, sin pagos, correos ni llamadas de IA.

### Barra inferior y zona segura de Android

`index.html` debe conservar el viewport estándar, sin `viewport-fit=cover`: la barra inferior fija ya considera las zonas seguras, y extender la página hasta el borde puede hacer que el menú quede desplazado sobre la navegación del sistema. Tras publicar cambios del viewport, comprobar el HTML servido por Hostinger y abrir la app Android instalada; no alcanza con validar el navegador de escritorio.

La URL canónica compartida con la app Android es `https://www.drhappy.com.ar/`. El `.htaccess` redirige el dominio raíz y HTTP antes de servir la app; no quitar esa redirección, porque el almacenamiento de sesión del navegador no se comparte entre `drhappy.com.ar` y `www.drhappy.com.ar`. El inicio de sesión profesional continúa usando la sesión persistida y su vencimiento validado por el servidor.

Al iniciar sesión, los controles quedan bloqueados para evitar envíos duplicados. Una tarjeta centrada muestra el logo de Dr. H dentro de un aro con el progreso del 0 al 100%; solo completa el aro cuando termina de cargar la sesión.

Los encabezados de navegación (Balance, Turnera, Mis pacientes, Herramientas y páginas relacionadas) usan márgenes y espaciado compactos, sin alterar las barras clínicas. El Balance presenta un solo título principal, sus cuatro totales en dos columnas en móvil y cuatro en escritorio, con importes completos que pueden ocupar varias líneas. Las seis acciones de Turnera conservan todos sus accesos en una grilla de dos columnas en móvil; los controles mantienen una altura táctil mínima de 44 px.

La ficha médica admite peso inicial (kg), talla (cm), tensión arterial inicial (sistólica/diastólica en mmHg) y medicación habitual; todos son opcionales. Peso y talla aceptan coma o punto decimal, pero no cero, valores negativos ni texto. La fecha del peso se registra automáticamente al crear una ficha nueva y no tiene un campo visible. Al editar una ficha previa se conserva su fecha conocida; los pesos antiguos sin fecha siguen sin fecha. Para nuevas mediciones se utiliza la evolución, sin modificar la fecha original.

Al guardar una ficha médica nueva se crea una sola **Primera atención**, con fecha/hora, resumen de los datos aportados y firma electrónica del profesional. Se muestra debajo de la ficha y en Evoluciones, y se incluye al imprimir/exportar. No se crea retrospectivamente en pacientes existentes ni se sobrescribe al modificar la ficha base. Si la creación proviene de un turno, el registro inicial incorpora ese vínculo y no agrega otra atención administrativa duplicada. Su corrección utiliza el mismo circuito auditado de 24 horas que las otras evoluciones.

El checklist de antecedentes frecuentes agrega líneas al campo libre de patologías sin borrar el texto previo; las opciones no seleccionadas no afirman ausencia de enfermedad. Alergias exige indicar a qué; queda en antecedentes y se conserva en impresión, exportación y contexto de Sofía. «Evolucionar paciente» está debajo del checklist; primero debe guardarse la ficha y cualquier cambio pendiente.

El IMC es peso / talla en metros al cuadrado. Con fecha de nacimiento y de medición válidas, se aplican categorías OMS solo desde los 18 años: bajo peso <18,5; normopeso 18,5–<25; sobrepeso 25–<30; obesidad I 30–<35, II 35–<40, III ≥40. Los límites se comparan con el IMC sin redondear. Sin edad/fecha comprobable se muestra únicamente el número; en menores se requiere interpretación por edad y sexo y en embarazo no deben usarse estos cortes.

Cada evolución admite peso actual, tensión arterial actual, agregado de fármacos y estudios complementarios solicitados. Al guardarla se conserva la talla utilizada para su IMC, de modo que editar la talla de la ficha no recalcula atenciones anteriores. El seguimiento muestra las mediciones por fecha, categorías, diferencias de peso (kg y %) e IMC respecto del inicial, con valores destacados horizontalmente. Si falta talla puede registrarse peso sin inventar un IMC. La tensión arterial de cada consulta es opcional y se valida como la inicial, sin reemplazarla.

En adultos, una caída ≥5% respecto del mayor peso previo fechado dentro de los últimos seis meses calendario muestra «Pérdida de peso relevante: revisar si fue intencional y valorar clínicamente». Se incluyen el peso inicial solo si tiene fecha y las evoluciones anteriores; no se compara con registros futuros, sin fecha o del mismo día. Las fechas ISO de evoluciones se interpretan en el calendario argentino. Se indica la medición de referencia y el porcentaje: no diagnostica enfermedad ni presupone involuntariedad. La diferencia desde el inicial sigue disponible aunque su fecha sea desconocida. Referencias: [OMS, categorías IMC](https://www.who.int/data/nutrition/nlis/info/malnutrition-in-women) y [BMJ Best Practice, evaluación de pérdida de peso](https://bestpractice.bmj.com/topics/en-us/548).

La ficha existente se mantiene bloqueada: tocar un campo muestra una confirmación con «Sí, modificar»/«Cancelar» antes de habilitarlo. Por teclado, Enter sobre el bloque solicita la misma confirmación. No se ofrece edición de fichas ajenas. Hay un solo «Guardar ficha» en la barra de acciones. En PC con mouse, el dock inferior se oculta y aparece al acercarse a los últimos 32 px del borde inferior; permanece visible por hover o foco de teclado. En dispositivos táctiles se conserva la navegación existente.

### Corrección de evoluciones firmadas

Cada evolución clínica firmada permite **Corregir evolución (hasta 24 h)** únicamente a su autor, desde el guardado original y antes de cumplirse 24 horas (el límite exacto queda bloqueado). Se exige motivo, confirmación y una nueva firma. La fecha original, los vínculos y la talla histórica se conservan; volver a firmar no reinicia el plazo. El servidor conserva las versiones anteriores completas con su firma/sello, fecha de corrección y motivo. El historial puede desplegarse y también se incluye al imprimir la atención o el resumen. El correo de indicaciones usa solo la versión actual: no incluye el historial ni el motivo de la corrección.

Requiere conexión: la nueva versión solo se muestra como guardada tras confirmación del servidor. La autorización, plazo y hash de la versión esperada se revalidan al guardar con bloqueo transaccional. Una pestaña desactualizada o la sincronización común no pueden sobrescribir una evolución firmada; deben recargar la ficha. Las copias PDF y emails ya enviados no se actualizan automáticamente. Sin autor identificable en el sello no se habilita corrección; las entradas generadas por certificados, videoconsultas o consultas virtuales mantienen su circuito documental y no se editan con este botón.

Despliegue: migraciones `20261008010000_clinical_consultation_corrections.sql` y `20261008020000_clinical_correction_conflict_status.sql`, funciones `consultation-correction` y `workspace-data`. El RPC de corrección solo admite `service_role`; el endpoint valida la sesión profesional. Los conflictos de versión devuelven HTTP 409 sin reintentos por fallos transitorios. Prueba SQL transaccional (fixtures ficticios, rollback): `supabase db query --linked --file tests/consultation-correction.database.sql`. Prueba real opcional: `TEST_CORRECTION_LIVE=1 node tests/consultation-correction.live.mjs` (crear y eliminar cuenta/sesión/paciente exclusivamente ficticios en el proyecto vinculado). Las correcciones no reemplazan los procedimientos legales aplicables a una historia clínica ni equivalen a firma digital certificada.

Ambas pantallas tienen distribución compacta: datos filiatorios y afiliación plegados en fichas existentes (abiertos al crear una ficha), resumen breve, medidas en una fila con IMC al lado y botones de tamaño acotado. Los campos tienen anchos según su contenido esperado, sin límites de caracteres: nombre/apellido 220 px, obra social 240 px, afiliado 180 px y plan 160 px en escritorio. Las medidas usan 140 px; motivo 520 px y diagnóstico 620 px como máximo. Se adaptan al ancho disponible en móvil. La barra de acciones de la ficha permanece accesible al desplazarse en escritorio; en móvil se conserva el tamaño táctil y el texto de 16 px de los campos. Antecedentes, internación y cirugías forman una columna independiente del selector de medicación, para que este no deje huecos entre los antecedentes. Un único campo de patologías combina los antecedentes conocidos y crónicos de fichas anteriores sin descartar ninguno. Diagnóstico principal y sospecha diagnóstica buscan por aproximación en CIE-10 y el catálogo propio; al guardar un diagnóstico manual se reutiliza la memoria existente.

Los dos campos de medicación permiten escritura manual o búsqueda de genéricos con concentración y presentación del vademécum. Al elegir una presentación se puede consultar la posología de referencia y completar la pauta real del paciente antes de agregarla. Nunca se infiere una pauta individual a partir de la dosis de referencia. Los fármacos agregados quedan solo en la evolución fechada: no hay casilla de incorporación ni actualización automática de la medicación habitual. Los estudios solicitados admiten texto libre y búsqueda de prácticas por nombre/código en el mismo catálogo usado para órdenes. Seleccionar una práctica agrega su nombre, código y ámbito sin reemplazar el texto previo; no crea una orden automáticamente ni un estado de realizado/pendiente.

La evolución comienza por peso, TA actual e IMC, antes del motivo y enfermedad actual (con dictado), seguida de sospecha diagnóstica, estudios complementarios opcionales y, al final, tratamiento junto al agregado de fármacos. No tiene campos separados de signos/síntomas, pensamiento médico ni interrogatorio para Sofía. Los registros históricos mantienen sus campos originales. El desplegable de filiatorios es un control con fondo, borde, foco visible y altura táctil de al menos 44 px.

Cada evolución guardada tiene «Enviar por mail tratamiento y estudios solicitados». Requiere un email válido registrado en la ficha y al menos una indicación. Antes de enviar muestra destinatario, fecha y contenido para confirmar; sincroniza la evolución en la nube y llama a `consultation-instructions` con los IDs, no con texto clínico ni un destinatario alternativo. La función valida la sesión profesional, consulta solo su workspace y toma el correo y los campos guardados. En fichas compartidas solo permite las evoluciones firmadas por quien envía. El email incluye únicamente estudios, tratamiento, fármacos y la pauta escrita, con fecha y firma del profesional; no incluye diagnóstico, motivo, enfermedad actual, antecedentes, medicación habitual, medidas ni resumen de Sofía. No completa dosis por su cuenta ni reemplaza recetas/órdenes.

El envío reutiliza el servicio SMTP Hostinger `send-email`. Su aceptación no garantiza recepción: el paciente debe comprobar su bandeja y spam. Se bloquean clics repetidos mientras se envía; ante timeout o respuesta no confirmada no hay reintento automático y se pide verificar con el paciente antes de volver a enviar. El envío es manual, no un recordatorio periódico, y no modifica la evolución ni el borrador. Desplegar `consultation-instructions` con `--no-verify-jwt`: valida la sesión en su handler, siguiendo el esquema existente. No requiere migración SQL.

«Valorar evolución con Sofía» analiza todos los campos actuales y un archivo opcional mediante el modo `clinical-evolution-review`, una sola llamada sin herramientas de acciones. Devuelve un cuadro separado de resumen/reflexión editable, sin reemplazar campos manuales. Solo se guarda si se elige «Adjuntar resumen al guardar»; editar la evolución exige volver a aprobar su incorporación. El archivo original se adjunta a la ficha al guardar; cargarlo o analizarlo no guarda la evolución. Se rechazan respuestas tardías si cambió la evolución o el contexto de paciente/pantalla. La función `ai-assistant` debe desplegarse junto con este cambio.

Los campos se guardan en el JSON de pacientes existente, se conservan al recargar e importar/exportar respaldos y aparecen en la impresión/PDF de la historia y de cada evolución. Los nuevos datos de seguimiento integran el sello de las nuevas evoluciones; no se modifica el contenido ni la firma de evoluciones anteriores. No requiere migración de base de datos.

Validación específica: `node --test tests/clinical-follow-up.test.mjs tests/patient-document-print.test.mjs tests/consultation-instructions.test.mjs`. Con Vite activo, ejecutar `tests/mobile-session.browser.mjs` con `TEST_CLINICAL_FOLLOW_UP=1` y `TEST_APP_ORIGIN` para comprobar formularios, dimensiones, pantallas móviles, medicación, diagnóstico propio, aprobación/rechazo de la revisión simulada, firma, persistencia e impresión. `TEST_CLINICAL_CAPTURE_DIR` permite guardar capturas y PDF largos de ambas pantallas con datos ficticios; no modifica pacientes reales.

## Identidad visual

El modelo 08 (monograma Dr. H con sonrisa, sin caduceo) es la identidad principal. `public/brand-mark.svg` es el original vectorial; `BrandMark` muestra su copia `public/favicon.svg` en el acceso, la cabecera y la bienvenida. Los iconos PNG de 192/512 px, el icono maskable y el Apple touch icon usan el mismo diseño. La variante maskable deja el monograma dentro de la zona segura central para recortes circulares.

Las referencias de instalación llevan la versión `drh-08` para renovar los iconos sin cambiar el nombre, el inicio ni el ámbito de la PWA. El navegador puede actualizar una instalación existente, pero no se garantiza una renovación inmediata del icono del sistema; si permanece el anterior, volver a añadir el acceso o reinstalar la PWA. Esto no borra la cuenta ni sus datos en la nube. No borrar los datos del sitio.

El inicio público ofrece «Instalar app» en celulares sin exigir una sesión. Si el navegador emite `beforeinstallprompt`, el botón abre su diálogo nativo; de lo contrario muestra instrucciones (Safari y Compartir en iPhone/iPad, menú de instalación en Android). El aviso automático se puede posponer siete días, pero el botón público sigue disponible. No se ofrece al abrir la PWA en modo instalado (standalone, minimal-ui o fullscreen) ni después de una instalación confirmada en esa visita. No es posible instalar sin confirmación del usuario ni detectar todos los accesos directos instalados desde una pestaña del navegador.

### Pantalla completa en móvil

El manifiesto solicita `display: fullscreen` para la app instalada. Android y el navegador deciden si ocultan las barras del sistema; los controles pueden reaparecer al deslizar desde los bordes. Una instalación existente puede tardar en actualizar su modo de pantalla después del despliegue. Cerrar y volver a abrir; si conserva el modo anterior, reinstalar el acceso sin borrar los datos del sitio.

Se conserva el flujo habitual: entrar a la página desde Google o el navegador, aceptar «Instalar app» y luego abrir Dr Happy desde su icono en el inicio. No hay botones de pantalla completa ni solicitudes de Fullscreen API: el modo se solicita automáticamente al abrir la app instalada mediante el manifiesto. Una pestaña del navegador conserva la interfaz de Chrome. Las zonas seguras protegen los botones y la cabecera frente a recortes y gestos. La barra inferior mantiene sus cinco accesos.

El login con Google regresa al mismo origen y ruta desde donde se inició, sin forzar el cambio entre `drhappy.com.ar` y `www.drhappy.com.ar` ni reenviar parámetros o fragmentos anteriores. Ambos dominios deben estar autorizados en las Redirect URLs de Supabase; si no lo están, Supabase puede usar su Site URL y el retorno quedar fuera del ámbito de la PWA. Validar el retorno con `node --test tests/google-oauth-return.test.mjs`; la prueba cubre ambos dominios, la ruta de entrada, desarrollo local y errores del proveedor. La comprobación final del cierre de la ventana externa de Google requiere un dispositivo Android con la app instalada.

## Carga del inicio público

El título SEO y las vistas previas al compartir usan «Dr Happy | Historia clínica digital y Turnos», sin restringir la marca a odontología. La descripción incluye odontograma, turnos, Sofía IA y la prueba de 7 días. Google puede elegir otro título o fragmento y necesita volver a rastrear la portada para reflejar los cambios.

### Google Search Console y textos públicos

`index.html` define el título, la descripción para buscadores, Open Graph/Twitter y los datos estructurados. Al cambiar la descripción, mantener esas referencias coherentes. Los textos visibles de los servicios están en la portada de `src/App.tsx` y sus componentes promocionales; Google también puede usarlos para generar el fragmento. Los módulos privados no son páginas comerciales independientes para indexar.

La introducción pública identifica expresamente a Dr Happy como plataforma de gestión de consultorios para profesionales de la salud en Argentina. Los datos estructurados conectan `WebSite`, `WebPage` y `WebApplication` mediante identificadores estables: la marca es un producto de software, no un consultorio declarado como `MedicalBusiness`. Esta descripción no garantiza resultados enriquecidos, posiciones ni que Google seleccione la portada para cada búsqueda.

La portada y `public/privacidad.html` declaran su URL canónica con `https://www.drhappy.com.ar/`. Las versiones sin `www` siguen funcionando sin redirección global para preservar sesiones y retornos de la app. Que Search Console excluya la versión HTTP por redirección o la versión sin `www` como alternativa canónica es esperado; inspeccionar la URL HTTPS con `www` para evaluar la indexación de la portada.

`public/robots.txt` anuncia `public/sitemap.xml`, que incluye únicamente portada y privacidad. Actualizar `lastmod` cuando cambie realmente cada página, no con cada compilación. No agregar historias clínicas, formularios con tokens ni pantallas privadas. Las páginas nuevas de servicios necesitarían contenido público propio antes de incorporarse al sitemap.

La portada y privacidad usan `public/icon-192.png` como favicon PNG cuadrado, con URL estable y el monograma nuevo. El SVG sigue disponible para la identidad de la app y los iconos de instalación conservan su configuración. Google puede tardar días o semanas en volver a rastrear y procesar el icono; cambiarlo no garantiza su aparición inmediata ni una posición en las búsquedas.

Las vistas previas al compartir la portada, el registro de pacientes y la orientación virtual usan `public/social-preview-drh-08.png` (1200 x 630), con monograma Dr. H, nombre Dr Happy y el eslogan vigente. Su fuente editable es `public/social-preview-drh-08.svg`; al modificarla, rasterizar el SVG con un canvas del navegador de 1200 x 630 y exportarlo como PNG, sin depender del zoom o escalado de una captura de pantalla. La URL versionada diferencia esta tarjeta de `store-feature-graphic.png`, que se conserva por compatibilidad. Open Graph y Twitter deben señalar la misma imagen pública HTTPS. No incluir información de pacientes en las tarjetas.

WhatsApp mantiene su propia caché de vistas previas: una imagen nueva no cambia mensajes ya enviados ni garantiza una actualización inmediata para enlaces guardados. Para probar una vista previa nueva de la portada se puede compartir `https://www.drhappy.com.ar/?share=drh08`; es una variante del mismo inicio, no una nueva página canónica. No agregar parámetros ni copiar tokens de enlaces de pacientes a herramientas externas de depuración. La caché del favicon de Google es independiente de la de WhatsApp y de la caché local del navegador.

Tras publicar, inspeccionar `https://www.drhappy.com.ar/` en Search Console, probar la URL publicada y solicitar indexación. El sitemap conserva `https://www.drhappy.com.ar/sitemap.xml`; se puede reenviar si persiste un error de procesamiento. No usar retiradas de URLs para resolver variantes canónicas. Validar los archivos fuente con `node --test tests/public-seo.test.mjs`; después de `npm run build`, repetir con `SEO_BUILD_DIR=dist` para verificar los archivos publicados.

Los primeros flyers son Atención médica (para médicos), Odontograma, Turnera y Ambulancia; Sofía y las demás herramientas continúan debajo. El flyer dental reproduce una demostración ilustrativa de 12 segundos al pasar el mouse o tocarlo: cursor, selección de la pieza 36, ampliación y marcas por superficie en rojo y azul. La demostración ocupa el recuadro completo sin cambiar su tamaño, abrir ventanas, consultar pacientes ni guardar datos. Al retirar el mouse, perder el foco o presionar Escape vuelve la promoción; otro toque reinicia la secuencia. Esta demostración activada por el visitante reproduce la secuencia completa incluso con «reducir movimiento»; las demás animaciones de la app conservan esa preferencia.

El acceso comienza plegado en «Iniciar sesión» y despliega el formulario al tocarlo. Recuperación y confirmación de email se muestran automáticamente cuando corresponden. «Crear usuario» abre todos los campos del registro en dos columnas, sin scroll interno del formulario; el fondo del modal admite desplazamiento únicamente si la pantalla o el teclado reducen el espacio disponible. El envío sigue usando el circuito de confirmación por código de email.

La cabecera pública muestra el logo, el nombre y el eslogan. En móvil se usa una composición horizontal compacta; la instalación se ofrece en una tarjeta fija superior, cerrable durante la visita, sin un modal automático antes del login. «Más opciones» conserva instalación, compartir y soporte. El login móvil coloca usuario y contraseña uno debajo del otro, con «Iniciar sesión» y «Google» juntos en una fila de botones compactos (área táctil mínima de 44 px), y evita repetir la marca de la cabecera. Google conserva el nombre accesible «Iniciar sesión con Google». Los formularios de registro, recuperación y confirmación de email mantienen sus funciones.

En navegadores compatibles, el acceso también puede usar passkeys: el profesional registra y administra sus dispositivos en Perfil → Seguridad, y luego puede iniciar sesión sin escribir usuario ni contraseña. El dispositivo verifica localmente la huella, el rostro o su método de desbloqueo; el servidor valida la clave pública y no recibe ni almacena datos biométricos. Para activarlo en producción, aplicar `20261012010000_professional_passkeys.sql`, desplegar la función `passkey-auth` y publicar el frontend; el origen permitido es `https://www.drhappy.com.ar`.

El inicio muestra la oferta y el formulario de acceso sin la espera de la bienvenida animada. La restauración de una sesión guardada sigue validando la identidad antes de mostrar el espacio clínico. Diagnósticos, vademécum y noticias se cargan solo con un profesional autenticado; el catálogo CIE-10 empaquetado se importa bajo demanda, sin consultar un archivo público inexistente. Los lectores DOCX, PDF y de códigos se importan al usar esas herramientas. Estos cambios reducen la carga inicial, pero no garantizan la aprobación de Google Ads.

Validar con `npm run build` y `node tests/mobile-session.browser.mjs` contra el servidor local (`TEST_APP_ORIGIN` permite probar el build). La prueba comprueba cargas clínicas tras restaurar sesión y su ausencia al volver al inicio público.

## Formularios y gestos en iPhone

En pantallas menores a 900 px o dispositivos con puntero táctil, los campos de texto, selectores y áreas de texto tienen un mínimo de 16 px para evitar el zoom automático al enfocarlos en Safari. Los tamaños mayores se conservan y los controles nativos pueden contraerse dentro de su contenedor. El ajuste automático de texto se fija en 100% para estabilizar la orientación; el zoom manual sigue permitido, también dentro del modal de turnos. Se mantienen los desplazamientos internos del odontograma y las tablas, sin ocultar globalmente los desbordes.

`node tests/mobile-session.browser.mjs` comprueba fuentes y ancho del documento a 320, 375, 390, 430 y 844 px con entrada táctil emulada: inicio, pacientes, nueva ficha, odontograma, perfil, turnera, modal de turno, herramientas, acceso, registro y recuperación. Usa Edge/Chromium; no sustituye una prueba de Safari en iPhone real con teclado abierto, rotación y zoom manual.

## Documentos del paciente y anexos del resumen PDF

La ficha clínica médica y su evolución muestran «Documentos agregados» como lista plegable, sin miniaturas. Las fichas de papel se identifican por tipo y fecha de incorporación; los otros archivos conservan su nombre. «Ver original» abre el documento digitalizado. Los adjuntos existentes se conservan sin migrarlos ni duplicarlos.

«Subir ficha papel» clasifica la foto o el PDF como historia previa y lo incluye siempre como anexo del resumen y de la impresión individual. «Agregar foto o PDF» permite adjuntar otros documentos; cada uno tiene una casilla «Incluir en resumen PDF» que solo afecta a la selección de impresión de ese paciente, no al archivo guardado. Los no seleccionados figuran en el índice como disponibles en la ficha pero no incluidos en ese anexo.

La exportación coloca la información clínica primero y los documentos después: una página de anexo por imagen o página del PDF, con fecha y numeración. Los PDF se renderizan con el lector y el worker de PDF.js servidos desde la propia app, sin servicios externos. `public/.htaccess` configura `.mjs` como JavaScript para que el navegador pueda cargar el worker en Hostinger. La impresión espera a todas las imágenes; un PDF ilegible, protegido o dañado impide imprimir un resumen parcial y muestra un error. El documento de origen permanece guardado; las imágenes temporales de los PDF se generan solo para imprimir. La transcripción con Sofía es opcional, requiere revisión profesional y nunca sustituye al documento digitalizado.

Se mantiene la compresión de fotos a JPEG (lado máximo de 1800 px) y el límite de 6 MB por PDF. La lista plegable reduce espacio visual, no almacenamiento; conviene comprobar la legibilidad del archivo digitalizado. No se modifica el almacenamiento local y la sincronización existentes.

Validar con `node --test tests/patient-document-print.test.mjs`, `npm run build` y `node tests/mobile-session.browser.mjs` contra el build servido mediante `TEST_APP_ORIGIN`. `TEST_PATIENT_DOCUMENTS=1` ejecuta solo el recorrido de documentos. La prueba de navegador comprueba la lista móvil, adjuntos anteriores, PDF de dos páginas vertical/horizontal, selección opcional, exportación real de ocho páginas, persistencia de carga y errores sin impresión incompleta.

## Menú de Inicio móvil

La botonera móvil usa tres columnas compactas, con todos los accesos del mismo tamaño y la guía de primeros pasos debajo. Mantener un botón presionado durante 450 ms permite arrastrarlo; los demás accesos se reacomodan. Un desplazamiento de más de 8 px antes de activarse cancela el arrastre para permitir el scroll normal. Soltar guarda el orden por usuario en el almacenamiento local del dispositivo; no se sincroniza con otros teléfonos. Las herramientas ocultas conservan su posición al habilitarse nuevamente, y las nuevas se agregan al final. Un fallo de lectura o guardado muestra una notificación. También se puede ordenar con espacio y las flechas usando un teclado. La navegación de PC y la barra inferior móvil no cambian.

Validar la persistencia y reordenación con `node --test tests/mobile-home-order.test.mjs` y compilar con `npm run build`.

## Acceso completo de médicos

Los médicos tienen las herramientas clínicas completas durante los **7 días de prueba** y con suscripción activa no vencida, respetando los módulos habilitados por administración. Esto incluye consultas virtuales, certificados/órdenes pagos, videoconsulta, recetas, calendario, estadísticas y Balance. Atención habilita video/recetas; atención y Balance habilitan los dos enlaces pagos. Una configuración de módulos nula usa los módulos médicos predeterminados, incluido Balance; una lista explícita se respeta. No se otorgan permisos de administración ni se cambian los módulos o condiciones de acceso de odontología/psicología. Se conservan los cupos de Sofía y los requisitos de matrícula, firma, domicilio y conexión a Mercado Pago.

La política compartida `supabase/functions/_shared/medicalToolAccess.ts` controla frontend y funciones Edge; `20261010010000_medical_tools_full_access.sql` aplica la misma política al pase de videoconsulta, incluyendo revalidación al canjearlo, y `20261010020000_preserve_video_administrator_access.sql` conserva el privilegio administrativo previo independientemente de la especialidad. No se reinician pruebas ni se activan suscripciones. Vencidos, cancelados, inactivos o médicos con el módulo requerido deshabilitado no reciben los nuevos accesos. Pruebas: `tests/medical-tool-access.test.mjs`, `tests/medical-tools.edge.test.mjs`, `tests/medical-tool-access.sql` (transacción con rollback) y `tests/video-consultations.test.mjs`.

## Videoconsulta

La botonera general de Inicio y la navegación lateral de una sesión médica habilitada o administrativa ofrecen
«Videoconsulta», que abre `https://video.drhappy.com.ar/` en otra pestaña
con acceso automático, sin enviar contraseña ni sesión permanente por URL
ni compartir acceso al documento original. Se usa un pase aleatorio de un solo
uso, válido durante 60 segundos, enviado en el fragmento y eliminado al cargar.
No aparece para odontólogos ni en el inicio público.
El acceso directo al subdominio conserva el inicio de sesión manual. Ocultar
el acceso en la app no es el control de seguridad: `video-handoff` valida la
sesión profesional vigente y el permiso médico al emitir y canjear el
pase, y `video-access` sigue revalidando el permiso en el servidor de video.
Los ingresos con Google de la app también tienen sesión profesional y pueden
usar este acceso automático. El navegador debe permitir abrir otra pestaña.
Se requiere la migración `20261005010000_video_handoff.sql`, desplegar la función
`video-handoff` con `verify_jwt=false` y actualizar el servicio de video. No se necesitan claves nuevas en Hostinger.

El acceso también se ofrece desde el directorio y la ficha de un paciente propio, y desde un turno vinculado a una ficha guardada. El fragmento de acceso puede llevar los ID de paciente y turno para preseleccionarlos; se elimina al cargar y el enlace del invitado no incluye nombres, DNI ni esos ID. La sala vuelve a comprobar en el servidor la propiedad del paciente y la correspondencia del turno; un turno sin ficha vinculada requiere primero crear o vincular la ficha.

La migración `20261005020000_video_consultations.sql` y la función `video-consultations` (`verify_jwt=false`, autorización propia) agregan la selección de pacientes y el registro durable de cada sala: profesional, ID del paciente/turno, duración, creación, primera admisión, finalización y estado. Solo el servicio accede a la tabla; el servidor conserva una capacidad aleatoria de 256 bits para sus eventos, no enviada al navegador y guardada solo como hash en la base. Las fichas archivadas y de otro profesional no se ofrecen. El registro no crea por sí solo una evolución clínica y no guarda audio, video ni chat. La sala ofrece una transcripción experimental procesada solo dentro del navegador del profesional, descargable como dos archivos de texto separados (ver `video-service/README.md`). Al terminar, el profesional puede finalizar sin resumir (no usa consultas de Sofía) o pedir a Sofía un borrador (acción `summarize`, consume una consulta), corregirlo y guardarlo con `save-summary`: la migración `20261005030000_video_consultation_summary.sql` agrega la evolución `[VIDEOCONSULTA]` (id `video-<sala>`) a la ficha del paciente de forma atómica y una sola vez por sala. La transcripción en sí no se guarda. `workspace-data` conserva esas evoluciones aunque una pestaña de la app guarde datos viejos; para verlas hay que recargar la app.

Pruebas: `tests/video-handoff.sql` ejecuta verificaciones de permisos y caducidad
en una transacción con rollback. `tests/video-handoff.edge.mjs` prueba el canje
concurrente y el adaptador real de Node contra el proyecto configurado; requiere
CLI autenticada, funciones desplegadas y `LIVE_VIDEO_HANDOFF_TEST=1`. Crea una
cuenta sintética sin contraseña ni datos clínicos y elimina sus sesiones, pases
y cuenta en `finally`. La prueba usa el puerto local 5197. La suite
`tests/mobile-session.browser.mjs` verifica el acceso desde la app, aislamiento
del opener, ventanas bloqueadas, errores y cambios de cuenta. `TEST_VIDEO_ACCESS=1` limita ese recorrido a sesiones, navegación y acceso a video, sin las pruebas de flyers y documentos.

El servicio independiente vive en `../video-service`; su README detalla despliegue,
pruebas, límites, STUN/TURN y cierre de salas. La sala tiene invitación temporal,
admisión, audio/video y chat, sin grabación; la transcripción local es opcional y experimental. Se retiraron el cartel y la casilla de prueba técnica; eso no reemplaza las políticas de privacidad ni el consentimiento aplicables a la atención. Mantiene la validación de acceso profesional y STUN sin TURN: algunas redes pueden impedir conectar.

Validar metadatos con `node --test tests/video-consultations.test.mjs` y `tests/video-consultations.sql` (rollback). `LIVE_VIDEO_CONSULTATIONS_TEST=1 node tests/video-consultations.edge.mjs` comprueba Edge y Node desplegados, paciente/turno propios, admisión y cierre durables, con fixtures sintéticos eliminados en `finally`.

## Consulta virtual asistida

Disponible para médicos con acceso vigente y módulos de atención y Balance habilitados, además de administración. El profesional la activa desde **💬 Consultas virtuales**, fija el valor y comparte `https://drhappy.com.ar/consulta/<slug>`.

- `public/consulta/index.html`: formulario público con aviso visible de servicio **pago y no obligatorio**, filtro de señales de alarma (deriva a guardia/107 antes de cobrar), relato clínico con mínimo de 120 caracteres y 20 palabras junto a una guía para aportar contexto, hasta 3 fotos/PDF y pago con Mercado Pago del profesional. Con `?s=<token>` muestra el seguimiento y la descarga del PDF.
- `supabase/functions/virtual-consultations`: acciones públicas (`get-page`, `submit`, `status`) y del profesional (`get-settings`, `save-settings`, `list`, `attachments`, `response-pdf`, `mark-paid`, `draft`, `publish`, `decline`, `mark-recorded`). El envío también se guarda en `patient_invite_submissions`, por lo que el paciente se incorpora o completa por DNI. `draft` usa un cupo de Sofía; `publish` genera el PDF "Devolución de orientación virtual asistida" con firma gráfica y sello electrónico simple SHA-256, lo adjunta al email y conserva una copia privada accesible desde la bandeja profesional. El documento atribuye la orientación al profesional que la revisa y visa, no a la IA.
- `mercadopago-patient-webhook` acredita las referencias `vc_<id>` y avisa al profesional.
- Al visar, la app agrega a la historia clínica la evolución `virtual-<id>` y suma al **Balance de pagos** el cobro (`virtual-<id>`, total = abonado) de las consultas respondidas con pago aprobado o manual; al abrir la bandeja se completan las que falten. Los reembolsos de consultas derivadas a presencial se hacen manualmente desde Mercado Pago.
- El PDF no hereda el membrete físico configurado para certificados. Cada profesional puede definir un membrete propio opcional y cargar un logo PNG/JPG de hasta 300 KB desde la bandeja; si no configura uno, se usa su nombre profesional.

Desplegar con las migraciones `20261006010000_virtual_consultations.sql`, `20261006020000_virtual_consult_signature_seal.sql` y `20261006030000_virtual_consult_branding.sql`, luego `supabase functions deploy virtual-consultations --no-verify-jwt` (más `mercadopago-patient-webhook`).

## Enlace pago de certificados y órdenes

Es una herramienta separada de **Consultas virtuales**, **Invitar paciente** y la emisión gratuita desde la ficha. La ven médicos con acceso vigente y módulos de atención y Balance habilitados, además de administración; el Edge Function aplica la misma política. Cada perfil conserva su propia configuración, enlace fijo `/documentos/<slug>`, un solo arancel para cualquier motivo y su cuenta Mercado Pago conectada. El enlace queda deshabilitado hasta que el profesional configure el importe y lo active.

El profesional configura un solo arancel fijo para el enlace. El paciente completa sus datos y el «Motivo de solicitud»; al enviar, el formulario crea el checkout y lo redirige a Mercado Pago. El paciente no elige certificado, apto, constancia ni orden: una vez confirmado el pago, la solicitud aparece en la bandeja y llega un aviso por email al profesional con los datos de contacto y el motivo. El profesional evalúa qué respuesta o documento corresponde y lo prepara, firma y envía con la herramienta habitual. Ningún documento se genera automáticamente y el circuito gratis ni Consulta Virtual asistida cambian.

La solicitud incluye obra social/prepaga y número de afiliado opcionales (120/80 caracteres; el afiliado conserva ceros, letras y separadores). La migración `20261024020000_paid_document_patient_charts.sql` crea o vincula la ficha por DNI normalizado dentro del perfil al aprobarse el pago, en la misma transacción, aunque la app esté cerrada. Reintentos y solicitudes del mismo DNI reutilizan la ficha. Solo completa cobertura/contacto vacíos: no reemplaza datos existentes ni inventa evoluciones a partir del motivo. Una ficha archivada no se reactiva. Resolver la solicitud recupera la ficha persistida, precarga la cobertura del certificado y espera la sincronización antes de permitir su emisión/envío; los errores se muestran. `workspace-data` conserva fichas recibidas después de la última instantánea del cliente sin impedir la eliminación explícita de fichas conocidas. La recuperación administrativa de una solicitud histórica no reconstruye un PDF o una evolución que nunca se guardaron.

Validación: `node --test tests/paid-document-patients.test.mjs tests/paid-clinical-document-ledger.test.mjs tests/ledger-model.test.mjs` y `tests/paid-document-patients.database.sql` (transacción con rollback, sin correos ni pagos reales). `tests/paid-document-patients.live.mjs` requiere `TEST_PAID_DOCUMENT_LIVE=1` y `TEST_PATIENT_DB_DIR` apuntando a la app vinculada: crea fixtures temporales, comprueba dos aprobaciones concurrentes, permisos, cobertura, persistencia, eliminación explícita y limpieza final, sin llamar a Mercado Pago ni SMTP. Aplicar la migración antes de desplegar `paid-clinical-documents`, `workspace-data` y el frontend. El trigger usa la actualización ya validada por `mercadopago-patient-webhook`; no cambia el cobro ni agrega un segundo asiento al Balance.

El esquema protegido vive en `20261009010000_paid_clinical_documents.sql`; los endpoints de configuración, solicitudes y checkout están en `supabase/functions/paid-clinical-documents`. `mercadopago-patient-webhook` reconoce el prefijo `cd_<uuid>` sin cambiar el tratamiento previo de `vc_<uuid>` ni de turnos. El formulario público y el seguimiento se sirven desde `src/PaidClinicalDocumentsPublicPage.tsx`; `.htaccess` resuelve los enlaces fijos en Hostinger.

Con acceso al Balance, las solicitudes con pago `approved` y estado pendiente de revisión o respondida se incorporan automáticamente como «Solicitud de certificados y órdenes», totalmente cobradas y sin deuda, aunque aún no se haya emitido el documento. Se vinculan por el ID persistido de la ficha, con compatibilidad por DNI para solicitudes anteriores. Se consultan los pagos originales del perfil activo, paginados sin el límite de 100 de la bandeja, al entrar al Balance, regresar de la bandeja, recuperar el foco y cada minuto. No se copian al registro manual: el ID de solicitud evita duplicados y conserva el mismo cobro entre dispositivos. Los importes confirmados no se editan ni eliminan desde el Balance; su acción abre la bandeja de solicitudes. Los fallos de actualización se muestran explícitamente. También cuentan en los totales financieros; los certificados gratuitos y los pagos pendientes/rechazados no agregan ingresos. Validar con `node --test tests/paid-clinical-document-ledger.test.mjs tests/ledger-model.test.mjs`.

Despliegue: aplicar la migración y publicar `paid-clinical-documents` y `mercadopago-patient-webhook` con `verify_jwt=false`; luego publicar el build web y `public/.htaccess` en Hostinger. No se deben activar precios de prueba hasta comprobar la cuenta Mercado Pago conectada de cada perfil.

## Solicitudes de receta IOMA

Cada profesional médico puede habilitar Receta I.O.M.A. en su recepción de forma independiente de los documentos pagos y sin conectar Mercado Pago. El paciente informa sus datos, número de afiliado y medicación solicitada. No se solicitan ni almacenan capturas ni tokens. El profesional recibe un aviso por correo sin incluir datos clínicos. Si el envío del aviso falla, la solicitud permanece guardada y se informa al paciente.

La ficha se crea o reutiliza por DNI dentro del perfil del profesional; no se reactiva una ficha archivada. Al marcar la solicitud como atendida se registra una evolución de receta digital IOMA en esa ficha, sin emitir ni facturar automáticamente. El profesional coordina por fuera de la aplicación los datos adicionales que necesite. La entrega del correo no está garantizada.

Validación: `node --test tests/ioma-prescriptions.test.mjs tests/patient-reception.test.mjs` y `tests/ioma-prescriptions.database.sql` en transacción con rollback, junto con la prueba de reservas existentes. Aplicar la migración `20261120010000_ioma_prescription_requests.sql` antes de desplegar `ioma-prescriptions`, `patient-reception` y el frontend.

## Documentos clínicos

Desde la ficha del paciente, **Emitir certificado** permite elegir entre un certificado médico y una orden de estudios complementarios. En la orden se busca entre estudios frecuentes codificados o se agrega uno en texto libre; el profesional debe indicar el motivo clínico, puede añadir observaciones y revisar el borrador antes de emitir. Si el contenido no cabe en el PDF, se informa el error antes de guardar la orden. Ambos documentos se guardan en la historia clínica con firma, PDF y QR; las órdenes se identifican como tales en el historial, la descarga y el envío.

`public/study-nomenclator.json` contiene 3.534 prácticas extraídas del manual aportado, páginas físicas 9–98: 2.020 ambulatorias y 1.514 de internación del rango (imágenes, laboratorio y fisiokinesioterapia). Se corta antes del encabezado 3.4 «Prácticas en internación clínica», no se excluyen las imágenes/laboratorios anteriores ni kinesiología/traumatología. La metadata registra rango, exclusión y SHA-256 de la fuente. Para regenerarlo: `node scripts/extract-study-nomenclator.mjs "<ruta-local-al-manual.pdf>"`; el PDF no se publica en el repositorio. Se carga bajo demanda para no ampliar el bundle inicial. Buscar admite acentos, palabras combinadas, códigos y abreviaturas RX/TC/RM/ECO. Si la carga falla se informa explícitamente y permanece la escritura manual.

Los códigos del manual se rotulan **Nomenclador**, no SNOMED CT; el ámbito ambulatorio/internación se muestra para evitar confundir prácticas homónimas. La selección de `src/studyCatalog.ts` conserva además procedimientos activos verificados en [Snowstorm Test del Ministerio de Salud](https://snowstorm-test.msal.gob.ar/swagger-ui.html) (rama MAIN). **No es el catálogo completo ni una certificación de pertenencia a la Extensión Argentina de SNOMED CT**. Las órdenes antiguas sin discriminador de sistema conservan su contenido firmado y su interpretación SNOMED; el texto libre no se codifica.

### Ficha en papel

En la ficha del paciente (también al crearlo), **📷 Subir ficha papel** adjunta fotos o PDF de la historia clínica en papel. Las fotos se reducen a JPEG (lado mayor de 1800 px) y los PDF admiten hasta 6 MB. En un paciente ya guardado se guardan al instante; en un paciente nuevo o con la ficha en edición, al tocar «Guardar ficha».

**✨ Transcribir con Sofía** usa el modo `paper-record-transcription` de `ai-assistant` (sin herramientas, hasta 4000 tokens de salida) y consume una consulta de Sofía. La transcripción es literal, marca lo dudoso como `[ilegible]` o `[¿palabra?]` y no agrega diagnósticos. El profesional la revisa y edita antes de guardarla. Si Sofía responde que la ficha es ilegible, queda guardada solo como foto. Las fichas y sus transcripciones se ven en la vista clínica y se incluyen en la impresión de la historia.

### Dictado por voz

El dictado usa el reconocimiento de voz del navegador. En enfermedad actual se usa un único botón «Dictar» / «Detener dictado», con resultados provisionales habilitados tanto en escritorio como en Android. No se espera otra solicitud previa de micrófono: el reconocedor solicita sus permisos. Detener conserva el texto visible, incluidas las palabras provisionales, y rechaza eventos tardíos. Editar manualmente o cambiar de paciente/pantalla detiene el dictado. La disponibilidad y latencia efectiva dependen del navegador y de su servicio de reconocimiento. `src/dictation.ts` procesa el texto recibido en el equipo antes de escribirlo en enfermedad actual y diagnóstico final de ambulancia:

- Comandos: «coma», «punto», «punto y seguido», «punto y aparte» / «nuevo párrafo», «nueva línea», «punto y coma», «dos puntos», «abrir/cerrar pregunta» (o «signo de pregunta»), «abrir/cerrar exclamación», «abrir/cerrar paréntesis». «Coma» y «punto» no se convierten en contextos clínicos como «coma diabético» o «punto doloroso».
- Mayúscula al inicio de cada oración, signo `¿`/`¡` de apertura automático y espacios corregidos.
- Diccionario médico ampliable (`MEDICAL_CORRECTIONS`): medicamentos que el reconocedor separa mal, siglas (HTA, ACV, EPOC) y unidades (mg, ml, mcg, mmHg, °C).

La evolución ya no tiene un pulido separado: la revisión opcional se hace con «Valorar evolución con Sofía» y nunca reemplaza automáticamente lo dictado.

## Turneras y pacientes

Los horarios de consultorio (turnos manuales), la turnera gratuita y la turnera particular se configuran por separado; ninguna impone un límite horario a las otras. El cupo de una reserva pública se libera al cancelar el turno desde la agenda, incluso para los enlaces de turnos antiguos. La cancelación y la confirmación tardía de pagos se coordinan en la base de datos mediante `20261002010000_cancel_public_booking_appointment.sql`; aplicar esa migración antes de desplegar `public-booking` y `mercadopago-patient-webhook`.

Para médicos y psicólogos, un turno gratuito no crea una ficha clínica hasta que el profesional lo atiende. Para odontólogos, las reservas pendientes crean una ficha dental provisoria cuando se sincroniza su espacio de trabajo. «Atender» permite completar la ficha antes de la fecha del turno. Las fichas y los turnos se vinculan únicamente por DNI o por un ID de ficha ya vinculado y coherente con el DNI; compartir nombre, email o teléfono no identifica a un paciente. Si se cancela el selector nativo de compartir, no se abre WhatsApp automáticamente.

## Suscripciones, Sofía y recordatorios

### Notificaciones por email

Los envíos usan `send-email` y requieren SMTP configurado en Supabase. La presencia de una función en el código no confirma su despliegue, la ejecución del cron ni la llegada a la bandeja de entrada.

El aviso administrativo de alta incluye nombre, contacto, usuario, especialidad, matrícula, ID y origen, sin contraseña ni DNI. El destinatario es fijo en el servidor. Si falla SMTP, el alta se conserva, se registra el fallo y la respuesta incluye `adminEmailSent: false`; no hay reintento automático ni envío en cada login. Desplegar `auth-professional` y `auth-email-verification` con `_shared/adminRegistrationEmail.ts`, preservando sus valores JWT. No requiere migración ni frontend. Validar con `node --test tests/admin-registration-email.test.mjs` y `deno check` de ambos handlers.

| Acción | Destinatario | Condición |
| --- | --- | --- |
| Registro profesional | Profesional | Bienvenida al completar el alta; verificación de dirección solo si `VITE_ENABLE_EMAIL_VERIFICATION=true`. |
| Nuevo profesional | Administración (`alan.moodie@hotmail.com`) | Aviso servidor después de crear una cuenta por formulario, Google o formulario con verificación pendiente. No se repite por login, reenvío de código o confirmación. |
| Recuperación / cambio de contraseña | Profesional | Solicitud de recuperación o cambio completado. |
| Comunicado administrativo | Profesionales seleccionados | Envío manual desde administración. |
| Turno manual | Paciente | Email válido y opción de enviar confirmación seleccionada; también disponible el reenvío manual. |
| Reserva pública gratuita | Paciente | Confirmación al reservar; la particular envía instrucciones de pago y confirma al aprobar Mercado Pago. |
| Recordatorio de turno | Paciente | Cron nocturno a las 22:00 de Argentina, para turnos válidos del día siguiente. |
| Acciones de Sofía | Paciente | Confirmación, cancelación, reprogramación, aviso de pago o recordatorio solicitado, según la acción y disponibilidad de email. |
| Saldo pendiente | Paciente | Recordatorio manual desde balance o solicitado a Sofía. |
| Certificado / orden | Destinatario elegido por el profesional | Envío manual del documento emitido. |
| Baja de cuenta | Profesional | Archivo legal, según el recorrido de eliminación. |
| Registro por invitación | Profesional | Nuevo envío real guardado mediante «Invitar paciente», sin crear un turno. |
| Reserva por link de turnera | Profesional | Reserva guardada desde agenda pública gratuita/particular o enlace antiguo de turnos libres. |

Los dos últimos avisos se generan en el servidor, aunque la app del profesional esté cerrada. El asunto distingue «Nuevo registro por invitación» de «Nueva solicitud de turno por turnera». Incluyen origen, nombre y contacto; las reservas agregan fecha, hora, lugar y estado. Una particular pendiente de pago nunca se anuncia como confirmada. No se afirma que sea una persona nueva en la base: un paciente existente también puede usar los links. No se envían datos clínicos, DNI ni fecha de nacimiento.

El destinatario se consulta en el perfil guardado del profesional y, si no tiene dirección, en su cuenta; no se toma del formulario público. Los avisos se ejecutan después del guardado, no al abrir un link ni al importar la ficha. Si falla el envío, la respuesta informa `professionalEmailSent: false` y se registra el error con el identificador del evento, sin perder el registro ni inducir al paciente a reservar de nuevo. No hay reintentos automáticos ni garantía de recepción SMTP. El aviso inicial de una particular informa que falta pagar; no se agrega un segundo aviso al profesional desde el webhook de pago.

Para activar estos avisos, desplegar `patient-invite` y `public-booking` con su helper compartido. Mantienen `verify_jwt=false`: las acciones públicas validan el enlace y las privadas validan la sesión profesional dentro de la función. No requiere migraciones ni cambios en el frontend ni en las credenciales SMTP existentes. Validar con `node --test tests/professional-registration-email.test.mjs tests/registration-handlers.test.mjs tests/nightly-reminder.test.mjs` y `deno check --node-modules-dir=none supabase/functions/patient-invite/index.ts supabase/functions/public-booking/index.ts`. Las pruebas de handlers cubren invitaciones guardadas/rechazadas, bots, turnera gratuita, particular pendiente de pago, enlaces antiguos y fallos de correo sin perder las reservas.

Todos los planes pagos habilitan las mismas herramientas: 30 días ($15.000), 180 días ($78.000) o 365 días ($120.000). «Suscripción activa» abre «Mi suscripción» con el último período comprado, vencimiento, consumo de Sofía e historial de pagos. Una nueva compra suma días al vencimiento vigente; un pago de Mercado Pago se aplica una sola vez. Las activaciones administrativas anteriores pueden no tener una compra identificada.

Sofía incluye 100 consultas por mes calendario de Argentina en cualquier plan pago y 3 consultas en total durante la prueba de 7 días. Comprar más tiempo no reinicia el cupo. Una pregunta con varias llamadas internas cuenta como una consulta; confirmar una acción pendiente no consume otra pregunta. Las solicitudes concurrentes reservan cupo en la base antes de invocar la IA. Los fallos sin tokens registrados liberan la reserva; las solicitudes que ya consumieron tokens cuentan y conservan su consumo. Los tokens de entrada/salida se muestran como información, no como un límite adicional.

Los recordatorios automáticos se ejecutan una vez por día a las 22:00 de Argentina (01:00 UTC), para los turnos del día siguiente. No se envían recordatorios de 24 ni de 2 horas. Se excluyen cancelados, atendidos, pendientes de confirmación y reservas creadas después del corte. Los envíos se registran fuera de la agenda; un envío con resultado incierto no se reintenta automáticamente para evitar duplicados y requiere revisión. Un correo aceptado por SMTP no garantiza su llegada a la bandeja de entrada.

Aplicar `20261003010000_subscription_account_and_nightly_reminders.sql` y desplegar `subscription-account`, `mercadopago-webhook`, `ai-assistant` y `send-appointment-reminders`. La migración reemplaza la tarea de cinco minutos por el envío nocturno. El webhook debe aceptar notificaciones sin JWT de Mercado Pago; valida cada pago consultando al proveedor. Los precios del checkout siguen configurados en los secrets `MP_*_PRICE_ARS`.

## Ficha odontológica

Los profesionales con especialidad odontológica acceden a una ficha de dos caras en lugar del formulario médico extenso. El anverso contiene los datos básicos, odontograma FDI permanente y temporal, registros por superficie, referencias y observaciones. El reverso reúne tratamientos, presupuesto al paciente, costo interno y cuenta con debe/haber/saldo. El giro permite cambiar de cara sin salir del paciente, con una transición 3D de 0,8 segundos tanto desde las pestañas como desde el botón «Girar». Si el dispositivo solicita movimiento reducido, el cambio es inmediato.

En celulares (hasta 600 px), el odontograma completo entra en el ancho disponible. Tocarlo abre una ampliación centrada en la zona elegida; allí se selecciona la pieza y se vuelve al mismo editor individual. No se divide en cuadrantes ni se modifica el registro clínico. El botón de giro se muestra arriba. En el reverso, las mismas filas de tratamientos y movimientos se presentan como tarjetas verticales con etiquetas explícitas, manteniendo las acciones y los importes. La presentación de escritorio no cambia.

La cara inactiva no extiende el scroll de la ficha móvil; se conserva el espacio inferior necesario para la navegación. La impresión también está disponible en la barra de acciones de escritorio. El listado público de herramientas presenta el odontograma con un ícono dental y explica sus registros por superficie, finanzas integradas, uso móvil y PDF a color.

Las demás tarjetas públicas incluyen ilustraciones SVG propias, con el mismo estilo de trazo y color: ambulancia, estetoscopio, calendario, historia clínica, certificado, invitación, libro clínico y balance. En celulares pequeños se reorganizan para no superponerse al texto. Sofía y Mercado Pago conservan sus imágenes de identidad.

El botón móvil «Imprimir / PDF» prepara ambas caras en color mediante la impresión del navegador: elegir «Guardar como PDF» o una impresora en color. Incluye todos los dientes, marcas, observaciones, consentimiento, tratamientos, costos y movimientos, junto con paciente, profesional y fecha de emisión. Primero deben guardarse los cambios para evitar diferencias con la ficha y el balance. La ficha habitual reúne anverso y reverso en una sola página A4, aproximadamente media página por cara: el anverso combina odontograma y notas en dos columnas, y el reverso conserva las tablas y totales compactos. Las fichas extensas continúan en páginas adicionales sin recortar datos ni reducir progresivamente la letra. Los formularios de carga y controles de edición no se imprimen. El PDF se genera localmente, sin enviar datos a un servicio externo; la configuración de color de la impresora depende del dispositivo.

Las invitaciones y reservas generan fichas provisorias. «Guardar cambios» conserva la ficha sin marcar un turno como atendido; «Guardar atención» confirma la ficha y, si se abrió desde un turno vinculado, registra la atención. Los registros clínicos anteriores, certificados y órdenes se conservan y pueden consultarse.

Un presupuesto propuesto no genera deuda. Al aceptarlo, su importe se proyecta en el balance de pagos; los pagos registrados se descuentan del mismo tratamiento. El costo interno nunca se suma a la deuda. Los registros odontológicos del balance se modifican desde su ficha, no como copias independientes. «Mercado Pago» es el medio de un pago registrado manualmente: esta ficha no inicia ni confirma cobros automáticos. La anotación de consentimiento no reemplaza un documento firmado.

El guardado remoto conserva revisiones, verifica propiedad y especialidad, controla concurrencia e impide alterar pagos ya guardados. Ante un conflicto, los cambios permanecen en pantalla y se puede cargar la última ficha guardada con confirmación de descarte.

Para odontólogos, «Eliminar paciente» mueve la ficha a **Pacientes eliminados**, incluso si tiene atenciones confirmadas o pagos. Es la primera etapa: deja de aparecer en las listas activas y puede restaurarse. «Confirmar eliminación» pide una segunda confirmación y mueve la ficha al **Archivo confirmado**, sin restauración desde la app. Ambas etapas conservan íntegros la historia, las revisiones, los documentos, el presupuesto, los cobros, los costos y los saldos; las estadísticas y el balance siguen incluyéndolos. Desde el archivo o el balance se consulta la ficha en modo de solo lectura y se imprime el mismo PDF. No se pueden agregar atenciones, pagos o certificados mientras esté archivada.

Primero deben cancelarse los turnos futuros pendientes. Una nueva invitación o turno del mismo DNI no reactiva ni duplica una ficha archivada: se informa que debe revisarse el archivo. El servidor conserva las identidades ante guardados de sesiones antiguas y rechaza cambios clínicos a fichas archivadas. Las otras especialidades mantienen su comportamiento anterior.

Aplicar `20261004030000_dental_patient_archive.sql` antes de desplegar la nueva versión de `workspace-data` y el frontend. Las escrituras del archivo se realizan mediante RPC validada por sesión y propiedad; no hay eliminación física de pacientes ni de movimientos. `tests/dental-patient-archive.sql` comprueba el ciclo completo con datos ficticios dentro de una transacción que finaliza en `ROLLBACK`.

Aplicar `20261004010000_dental_records.sql` antes de desplegar `dental-records` y `workspace-data`, y luego publicar el frontend. `dental-records` valida la sesión profesional propia (`x-drhappy-session`); sus tablas y funciones de escritura no están disponibles para clientes anónimos.

`20261004020000_dental_internal_cost_format.sql` corrige únicamente el formato monetario del costo interno en las notas del balance, también para registros existentes, sin alterar presupuestos, pagos ni saldos.

Para odontólogos, el balance agrupa todas las intervenciones por ID de paciente en una sola tarjeta, con totales y tratamientos desplegables. Los filtros «Con saldo» y «Saldados» clasifican la cuenta completa; buscar una intervención encuentra al paciente sin ocultar otros movimientos de su cuenta. Los tratamientos saldados se conservan, no se eliminan. Las acciones de pago, recordatorio y consulta siguen disponibles en el detalle de cada intervención.

Las estadísticas incluyen un resumen financiero acumulado. Para odontólogos muestra únicamente presupuestos aceptados o realizados de sus fichas, cobros, deuda y costos internos registrados; no cuenta propuestas pendientes ni intervenciones manuales. El balance por paciente sigue incluyendo todos sus movimientos. Los costos no representan gastos efectivamente pagados y un costo ausente se distingue de un costo cero. Para las demás especialidades se conserva la lista de intervenciones y el resumen financiero usa los importes del balance.

## Ejecutar

### Restauración de sesión móvil y cambio de cuenta

La sesión profesional se conserva en un registro local ligado al ID de la cuenta y se restaura al reabrir la app, aunque el navegador haya perdido `sessionStorage`. Los servicios usan ese mismo registro y descartan respuestas pendientes de una cuenta anterior. Cambiar de cuenta en otra pestaña obliga a recargar la vista. El plazo del servidor sigue siendo de 12 horas; cerrar o minimizar la app no cierra la sesión por sí mismo.

Al restaurar se valida primero la identidad del servidor y luego se carga su espacio de trabajo. No se sobrescribe el perfil profesional con una copia local durante el inicio. Una sesión profesional inválida no puede continuar como una cuenta distinta de Google. «Cerrar sesión» borra inmediatamente la sesión local y bloquea el reingreso automático, aunque la desconexión de Google demore o falle. Los permisos de administrador y las cuentas existentes no se modifican.

`node --test tests/professional-session.test.mjs` verifica persistencia, pérdida del almacenamiento temporal, cambio de identidad, respuestas tardías y rechazo del fallback a otra cuenta.

Con Vite en `http://127.0.0.1:5175`, `node tests/mobile-session.browser.mjs` recorre la app real en un navegador aislado a 390 px con servicios simulados: recuperación sin `sessionStorage`, reanudación, recarga, cambio entre dos cuentas con respuestas demoradas, dos logins superpuestos y cierre explícito. No consulta ni modifica usuarios reales. `TEST_APP_ORIGIN` y `EDGE_EXECUTABLE` permiten cambiar servidor y navegador. Para publicar la corrección del servidor deben desplegarse las funciones que importan `_shared/professionalSession.ts`; el cambio no requiere una migración ni cambia los plazos de las sesiones.

### Avisos de errores

Los errores de acciones, acceso, turneras, certificados, invitaciones, suscripciones, soporte y ficha dental se anuncian mediante un toast global, visible sin volver al inicio ni hacer scroll. Se puede cerrar manualmente y desaparece después de 12 segundos; el tiempo se pausa al pasar el puntero o enfocar sus controles. Repetir una acción con el mismo error vuelve a mostrar el aviso y reinicia su tiempo, sin duplicarlo. Los errores diferentes pueden coexistir. Los mensajes junto a formularios y las acciones de reintento se conservan; los antiguos avisos rojos generales de la cabecera se reemplazan por el toast. Se respeta la preferencia de movimiento reducido y se anuncia el mensaje a lectores de pantalla.

Con Vite en `http://127.0.0.1:5175`, ejecutar `node tests/error-notifications.browser.mjs` para verificar el error real de impresión dental y el ciclo de los avisos en Edge aislado, sin datos reales. `TEST_APP_ORIGIN` permite cambiar el servidor; `EDGE_EXECUTABLE`, la ruta al navegador compatible con Chromium.

### Diseño de ficha odontológica (no habilitado en producción)

Con el servidor de desarrollo abierto, `/dental-design` muestra una demostración interactiva basada en el anverso y reverso de la ficha dental: odontograma FDI permanente/temporal, referencias, trabajos, presupuesto al paciente, costo interno y cuenta con debe/haber/saldo. Usa datos ficticios y un borrador local independiente (`drhappy-dental-design-preview-v1`); no invoca servicios ni modifica pacientes, turnos o balances reales. La ruta no se habilita en el build de producción.

La demostración no procesa pagos de Mercado Pago ni certifica consentimientos. Es independiente de las fichas odontológicas reales disponibles al ingresar con una cuenta de odontólogo.

```bash
npm install
npm run dev
```

## Usuario base

- Usuario: `admin`
- Contraseña: `admin`

El modo operativo usa Supabase. No se publican usuarios, contraseñas ni pacientes demo dentro de `public`.

## Comunidad compartida (Supabase)

Para que los nuevos profesionales y mensajes de comunidad se compartan entre distintos dispositivos, configura Supabase.

1. Crea un proyecto en Supabase.
2. Crea estas tablas en SQL Editor:

```sql
create extension if not exists pgcrypto;

create table if not exists professionals (
  id text primary key default gen_random_uuid()::text,
  username text not null unique,
  password text not null,
  full_name text not null,
  specialty text not null,
  license_number text not null,
  email text not null unique,
  network_memberships_json jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists community_messages (
  id text primary key default gen_random_uuid()::text,
  sender_id text not null references professionals(id) on delete cascade,
  recipient_id text not null references professionals(id) on delete cascade,
  text text,
  attachments_json jsonb not null default '[]'::jsonb,
  sent_at timestamptz not null default now()
);

create table if not exists user_workspaces (
  user_id text primary key references professionals(id) on delete cascade,
  profile_json jsonb not null default '{}'::jsonb,
  patients_json jsonb not null default '[]'::jsonb,
  appointments_json jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists password_recovery_challenges (
  user_id text primary key references professionals(id) on delete cascade,
  code text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists deleted_user_archives (
  id text primary key default gen_random_uuid()::text,
  deleted_user_id text not null,
  deleted_username text not null,
  deleted_full_name text not null,
  deleted_email text not null,
  deleted_at timestamptz not null default now(),
  deleted_by_user_id text not null,
  deleted_by_user_name text not null,
  patient_count integer not null default 0,
  appointment_count integer not null default 0,
  archive_json jsonb not null default '{}'::jsonb
);

alter table professionals enable row level security;
alter table community_messages enable row level security;
alter table user_workspaces enable row level security;
alter table password_recovery_challenges enable row level security;
alter table deleted_user_archives enable row level security;

drop policy if exists "professionals read write" on professionals;
create policy "professionals read write" on professionals
for all to public using (true) with check (true);

drop policy if exists "community read write" on community_messages;
create policy "community read write" on community_messages
for all to public using (true) with check (true);

drop policy if exists "workspaces read write" on user_workspaces;
create policy "workspaces read write" on user_workspaces
for all to public using (true) with check (true);

drop policy if exists "password recovery read write" on password_recovery_challenges;
create policy "password recovery read write" on password_recovery_challenges
for all to public using (true) with check (true);

drop policy if exists "deleted user archives read write" on deleted_user_archives;
create policy "deleted user archives read write" on deleted_user_archives
for all to public using (true) with check (true);

create index if not exists community_messages_recipient_sent_idx
  on community_messages (recipient_id, sent_at desc);

create index if not exists community_messages_pair_sent_idx
  on community_messages (sender_id, recipient_id, sent_at desc);

insert into professionals (
  id,
  username,
  password,
  full_name,
  specialty,
  license_number,
  email,
  network_memberships_json,
  active
)
values (
  'admin-general',
  'admin',
  'admin',
  'Administrador General',
  'Administración Clínica',
  'ADM 0001',
  'admin@drhappy.local',
  '[]'::jsonb,
  true
)
on conflict (id) do update
set username = excluded.username,
    password = excluded.password,
    full_name = excluded.full_name,
    specialty = excluded.specialty,
    license_number = excluded.license_number,
    email = excluded.email,
    network_memberships_json = excluded.network_memberships_json,
    active = excluded.active;

insert into user_workspaces (
  user_id,
  profile_json,
  patients_json,
  appointments_json
)
values (
  'admin-general',
  jsonb_build_object(
    'fullName', 'Administrador General',
    'specialty', 'Administración Clínica',
    'licenseNumber', 'ADM 0001',
    'email', 'admin@drhappy.local',
    'phone', '',
    'signatureText', 'Validado digitalmente por profesional de la salud.',
    'communitySeenMessageIds', jsonb_build_array()
  ),
  '[]'::jsonb,
  '[]'::jsonb
)
on conflict (user_id) do nothing;
```

Si tu tabla `professionals` ya existe, ejecuta además esta migración:

```sql
alter table professionals
add column if not exists network_memberships_json jsonb not null default '[]'::jsonb;

alter table professionals
add column if not exists active boolean not null default true;

alter table professionals
add column if not exists trial_started_at timestamptz;

alter table professionals
add column if not exists subscription_status text;

alter table professionals
add column if not exists subscription_expires_at timestamptz;

create table if not exists password_recovery_challenges (
  user_id text primary key references professionals(id) on delete cascade,
  code text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists deleted_user_archives (
  id text primary key default gen_random_uuid()::text,
  deleted_user_id text not null,
  deleted_username text not null,
  deleted_full_name text not null,
  deleted_email text not null,
  deleted_at timestamptz not null default now(),
  deleted_by_user_id text not null,
  deleted_by_user_name text not null,
  patient_count integer not null default 0,
  appointment_count integer not null default 0,
  archive_json jsonb not null default '{}'::jsonb
);

alter table password_recovery_challenges enable row level security;
alter table deleted_user_archives enable row level security;

drop policy if exists "password recovery read write" on password_recovery_challenges;
create policy "password recovery read write" on password_recovery_challenges
for all to public using (true) with check (true);

drop policy if exists "deleted user archives read write" on deleted_user_archives;
create policy "deleted user archives read write" on deleted_user_archives
for all to public using (true) with check (true);
```

3. Crea un archivo `.env.local` con:

```bash
VITE_SUPABASE_URL=tu_url_de_supabase
VITE_SUPABASE_ANON_KEY=tu_anon_key
```

Si no configuras esas variables, la app sigue funcionando en modo local (`localStorage`).

Con Supabase activo, los datos persistentes de negocio quedan en SQL:
- profesionales
- trial y suscripciones
- estado activo/inactivo
- redes de trabajo
- mensajes privados
- recuperación de contraseña
- archivos legales por usuarios eliminados
- base personal del profesional (perfil, pacientes, turnos y mensajes vistos)

El navegador conserva solamente estado local auxiliar:
- sesión iniciada
- tema visual
- caché temporal para acelerar carga o migraciones previas

La sesión profesional se restaura al recargar o reabrir la app en el mismo origen y dispositivo, siempre que el navegador conserve los datos del sitio y no hayan pasado 12 horas desde el inicio de sesión. Cerrar sesión o desactivar la cuenta invalida el acceso; `www.drhappy.com.ar` y `drhappy.com.ar` mantienen almacenamientos distintos.

## Suscripción con MercadoPago

La app ya puede iniciar el checkout mensual desde el botón **Suscribirme** si despliegas las Edge Functions de Supabase.

### Secrets requeridos en Supabase

```bash
MP_ACCESS_TOKEN=tu_access_token_de_mercadopago
APP_BASE_URL=https://www.drhappy.com.ar/
MP_BACK_URL_SUCCESS=https://www.drhappy.com.ar/
MP_BACK_URL_PENDING=https://www.drhappy.com.ar/
MP_BACK_URL_FAILURE=https://www.drhappy.com.ar/
MP_MONTHLY_PRICE_ARS=15000
MP_SEMIANNUAL_PRICE_ARS=78000
MP_ANNUAL_PRICE_ARS=120000
```

### Deploy de Edge Functions

Aplicá primero la migración `20261011010000_admin_subscription_payment_email.sql` para habilitar el registro del envío y sus reintentos. El webhook guarda cada pago aprobado en `subscription_payments` antes de intentar enviar el aviso al administrador. Si el correo falla, conserva el error, libera el reclamo y devuelve un error HTTP para permitir el reintento de Mercado Pago.

Desde la carpeta del proyecto:

```bash
supabase functions deploy create-mercadopago-checkout
supabase functions deploy mercadopago-webhook
supabase functions deploy fetch-medical-news
```

### Webhook de MercadoPago

Configura el webhook de la aplicación/aprobación de pagos apuntando a:

```text
https://stzsobirxdivbgqxwkhc.supabase.co/functions/v1/mercadopago-webhook
```

### Cómo funciona

1. El usuario toca **Suscribirme**.
2. La app invoca `create-mercadopago-checkout`.
3. La function crea una preferencia de Checkout Pro en MercadoPago.
4. MercadoPago envía el webhook a `mercadopago-webhook`.
5. Si el pago está aprobado, se actualiza `professionals.subscription_status = 'active'`
   y `professionals.subscription_expires_at` según el plan elegido:
   - mensual: 30 días
   - semestral: 180 días
   - anual: 365 días

## Catálogos locales

- [especialidades-medicas.csv](</C:/Users/alanm/OneDrive/Desktop/drhappy.github.io/dr happy/especialidades-medicas.csv>): base de especialidades con autocompletado por aproximación para alta y perfil.
- [vademecum.xlsx](</C:/Users/alanm/OneDrive/Desktop/drhappy.github.io/dr happy/public/vademecum.xlsx>): base actual del Vademécum visible en **Herramientas**. La app lee la primera hoja del Excel y busca por aproximación desde 4 letras, mostrando hasta 7 sugerencias por vez.

## Noticias médicas en inicio

La pantalla de inicio consume la Edge Function `fetch-medical-news`, que agrega noticias desde fuentes oficiales de la OMS y del Ministerio de Salud de la Nación, incluyendo imagen destacada, para mostrarlas dentro de la app en rotación automática. Ademas, se sumaron tarjetas fijas/manuales para NEJM, The Lancet, JAMA Network, The BMJ, Revista Argentina de Medicina y Salud Provincia porque varios de esos sitios bloquean el scraping automatico o no exponen un feed publico estable.

## Importación de padrón (Excel)

Desde la sección de pacientes podés subir un `.xlsx`, `.xls` o `.csv`.

Columnas reconocidas (con variaciones):
- Apellido (`apellido`, `apellidos`, `lastname`)
- Nombre (`nombre`, `nombres`, `firstname`)
- DNI (`dni`, `documento`)
- Obra social (`obrasocial`, `cobertura`, `seguro`)
- Fecha de nacimiento (`fechadenacimiento`, `nacimiento`, `birthdate`)

El sistema agrega o actualiza pacientes automáticamente por DNI.
