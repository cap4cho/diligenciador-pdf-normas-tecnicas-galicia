# Diligenciador de PDF · Normas técnicas de planeamiento urbanístico de Galicia

Web estática que añade una diligencia como **firma electrónica visible (PAdES)** a los PDF de los instrumentos de planeamiento urbanístico, muchos a la vez.
La firma la hace la **AutoFirma instalada en el ordenador de cada usuario**, con su propio certificado.
Los PDF **no se suben a ningún servidor**: se leen, se firman y se empaquetan en un ZIP dentro del navegador.

Interfaz en gallego, castellano, catalán y euskera.

> Proyecto independiente. No es un producto oficial de la Xunta de Galicia, del Gobierno de España ni de AutoFirma.
> Revisa el resultado antes de incorporarlo a un expediente.

## Las Normas técnicas

Las [Normas técnicas de planeamiento urbanístico de Galicia](https://territorioeurbanismo.xunta.gal/es/normativa/normas-tecnicas-de-planeamiento-urbanistico) regulan, entre otros aspectos, el formato de los documentos de planeamiento y su **diligenciado digital**:

- Orden del 10 de octubre de 2019 (DOG núm. 224, 25.11.2019), en vigor desde el 25.05.2020.
- Orden del 8 de abril de 2022 (DOG núm. 78, 25.04.2022), que las modifica, actualiza los anexos y añade el 9B.

Anexos más relacionados con esta herramienta:

- **Anexo 5:** modelo de cajetín y formato A1, A2, A3 y A4.
- **Anexo 9:** declaración responsable.
- **Anexo 9B:** declaración responsable del proceso de diligenciado.

La herramienta ayuda a colocar y firmar la diligencia, pero no comprueba que el documento cumpla las Normas. Las posiciones que trae por defecto son un punto de partida: ajústalas al cajetín de tus planos. Consulta siempre la versión vigente en la página de la Xunta.

## Publicarla

1. Sube el contenido de este repositorio a cualquier hosting web, o actívale GitHub Pages. No necesita PHP, base de datos ni Python.
2. Sírvela por **HTTPS**.
3. Si el servidor añade una cabecera `Content-Security-Policy`, debe permitir:
   - `script-src 'self' https://cdnjs.cloudflare.com` (pdf.js y JSZip)
   - `worker-src blob: https://cdnjs.cloudflare.com`
   - `connect-src 'self' blob: wss://127.0.0.1:*` (WebSocket local de AutoFirma)
   - el protocolo `afirma:` (con el que se lanza AutoFirma)

## Requisitos para quien la use

- Ordenador de escritorio (Windows, macOS o Linux). En móvil no funciona.
- [AutoFirma](https://firmaelectronica.gob.es/Home/Descargas.html) 1.8 o posterior.
- Chrome, Edge o Firefox actualizados.
- La primera vez, el navegador pregunta si se permite abrir AutoFirma.
- El certificado se elige una sola vez por tanda: los siguientes documentos reutilizan el mismo.

## Probarla en local

AutoScript **no funciona si la página se abre desde `localhost` o `127.0.0.1`**.
En XAMPP, ábrela con la IP de red del equipo, por ejemplo `http://IP-DEL-EQUIPO/diligenciador-pdf-normas-tecnicas-galicia/`.

## Cómo funciona

| Paso | Dónde | Qué hace |
|---|---|---|
| Elegir documentos | navegador | carpeta, archivos o arrastrar y soltar; se conserva la estructura de carpetas |
| Análisis | navegador (pdf.js) | tamaño A0–A4 y orientación de la 1.ª página **tal como se ve** (con `/Rotate` aplicado, igual que AutoFirma) |
| Posición | navegador | una regla por tamaño y orientación; vista previa sobre los propios PDF, arrastrando |
| Firma | AutoFirma del usuario (AutoScript, WebSocket local) | PAdES, SHA-256, firma visible en todas las páginas |
| Resultado | navegador (JSZip) | ZIP con los firmados (con sufijo opcional), los que no tienen regla copiados sin firmar e `_informe_firma.json` |

La configuración (reglas y texto) se guarda en el navegador (`localStorage`).
**Exportar** e **Importar** usan un archivo de texto con este formato:

```
A3 Horizontal 45 7 8 50 266 49 0
A4 Vertical 549 49 7 60 44 216 90

DILIXENCIA: texto de la diligencia...
```

`TAMAÑO ORIENTACIÓN X Y FUENTE MÁX_CARACTERES ANCHO ALTO GIRO`, en puntos desde la esquina inferior izquierda. ANCHO y ALTO a 0 = tamaño automático.

Los formatos que no son A0–A4 se guardan como `CORTOxLARGO` en puntos (por ejemplo `600x900 Vertical 20 40 8 60 0 0 90`).

Al elegir documentos, el lateral solo muestra las reglas de los formatos encontrados, con un círculo rojo que indica cuántos documentos hay de cada uno (el resto se puede mostrar con «Mostrar todas»). Si aparece un formato sin regla, se crea una automáticamente; los no normalizados se agrupan por tamaño (±10 pt), cada grupo con su vista previa y un aviso de que no cumplen estrictamente las normas técnicas.

## Archivos

```
index.html            página
css/app.css           estilos
js/util.js            utilidades y tamaños A
js/i18n.js            textos en gl / es / ca / eu
js/config.js          reglas: valores por defecto, importar/exportar
js/preview.js         vista previa y editor visual
js/files.js           selección y análisis de los PDF
js/sign.js            parámetros de la firma y llamada a AutoScript
js/normativa.js       enlaces a la normativa oficial de la Xunta (gl / es)
js/assistant.js       barra de pasos y recuadro «Siguiente paso»
js/app.js             interfaz, progreso, ZIP
vendor/autoscript.js  AutoScript 1.10.1 (Gobierno de España, GPL/EUPL), sin modificar
```

Librerías desde cdnjs: pdf.js 3.11.174 y JSZip 3.10.1.

## Interfaz asistida

- Barra de 4 pasos (Documentos → Posición de la firma → Firmar → Descargar) y un recuadro «Siguiente paso» con un botón para hacer lo que toca.
- Cada formato con documentos tiene un botón «Posición correcta» para darlo por revisado; el asistente lleva al siguiente sin revisar.
- Arriba a la derecha, enlaces a las Normas técnicas de planeamiento de la Xunta: Anexo 9 y 9B destacados, modelos de cajetín (Anexo 5, plantillas QGIS y ArcGIS) y el resto de normativa. En gallego se enlazan los documentos en gallego; en los demás idiomas, los de castellano.

## Limitaciones

- Todo se procesa en la memoria del navegador. Con selecciones muy grandes (más de ~500 MB) la página avisa: es mejor firmar por partes.
- Si un PDF no se puede leer (dañado o con contraseña), aparece en "No se pudieron leer" y no se firma.
- Las traducciones al catalán y al euskera conviene que las revise una persona nativa.

## Licencia

Publicado bajo la [EUPL 1.2](LICENSE).

Copyright © 2026 Alejandro Blanco

Componentes de terceros, cada uno con su propia licencia:

| Componente | Licencia | Cómo se usa |
|---|---|---|
| [AutoScript 1.10.1](https://github.com/ctt-gob-es/clienteafirma) | GPL 2+ / EUPL 1.1+ | incluido sin modificar en `vendor/` ([textos](vendor/licenses/)) |
| [pdf.js 3.11.174](https://github.com/mozilla/pdf.js) | Apache 2.0 | se carga desde cdnjs |
| [JSZip 3.10.1](https://github.com/Stuk/jszip) | MIT / GPL 3 | se carga desde cdnjs |
