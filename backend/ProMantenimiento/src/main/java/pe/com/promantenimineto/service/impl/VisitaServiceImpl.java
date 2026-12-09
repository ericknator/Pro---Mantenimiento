
package pe.com.promantenimineto.service.impl;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.beans.BeanUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import pe.com.promantenimineto.entity.AccesoVisitaEntity;
import pe.com.promantenimineto.entity.DecisionAccesoEntity;
import pe.com.promantenimineto.entity.EstadoVisitaEntity;
import pe.com.promantenimineto.entity.TipoVisitaEntity;
import pe.com.promantenimineto.entity.UsuarioPerfilEntity;
import pe.com.promantenimineto.entity.UsuarioUnidadEntity;
import pe.com.promantenimineto.entity.VisitaEntity;

import pe.com.promantenimineto.repository.AccesoVisitaRepository;
import pe.com.promantenimineto.repository.DecisionAccesoRepository;
import pe.com.promantenimineto.repository.EstadoVisitaRepository;
import pe.com.promantenimineto.repository.TipoVisitaRepository;
import pe.com.promantenimineto.repository.UsuarioPerfilRepository;
import pe.com.promantenimineto.repository.UsuarioUnidadRepository;
import pe.com.promantenimineto.repository.VisitaRepository;

import pe.com.promantenimineto.service.VisitaService;

@Service
public class VisitaServiceImpl implements VisitaService {

    @Autowired
    private VisitaRepository repositorio;

    @Autowired
    private UsuarioUnidadRepository usuarioUnidadRepositorio;

    @Autowired
    private TipoVisitaRepository tipoVisitaRepositorio;

    @Autowired
    private EstadoVisitaRepository estadoVisitaRepositorio;

    @Autowired
    private AccesoVisitaRepository accesoVisitaRepositorio;

    @Autowired
    private DecisionAccesoRepository decisionAccesoRepositorio;

    @Autowired
    private UsuarioPerfilRepository usuarioPerfilRepositorio;


    @Override
    public List<VisitaEntity> findAll() {
        return repositorio.findAll();
    }

    @Override
    public List<VisitaEntity> findAllCustom() {
        return repositorio.findAllCustom();
    }

    @Override
    public VisitaEntity findById(Long id) {
        return repositorio.findById(id).get();
    }

    @Override
    public List<VisitaEntity> findByAutorizadoPorId(Long usuarioId) {
        return repositorio.findByAutorizadoPorId(usuarioId);
    }
    
    @Override
    public List<VisitaEntity> findVisitasEsperadasHoy() {
        LocalDateTime inicioDia = LocalDate.now().atStartOfDay();
        LocalDateTime finDia = inicioDia.plusDays(1);

        return repositorio.findVisitasEsperadasHoy(inicioDia, finDia);
    }


    // =====================================================
    // HU-ACC-01: REGISTRAR PREAUTORIZACION
    // =====================================================

    @Override
    @Transactional
    public VisitaEntity add(VisitaEntity obj, Long usuarioId) {

        if (obj.getNombreVisitante() == null ||
            obj.getNombreVisitante().isBlank()) {
            throw new RuntimeException(
                "El nombre del visitante es obligatorio"
            );
        }

        if (obj.getDocumentoVisitante() == null ||
            obj.getDocumentoVisitante().isBlank()) {
            throw new RuntimeException(
                "El documento del visitante es obligatorio"
            );
        }

        if (obj.getTipoVisita() == null ||
            obj.getTipoVisita().getId() == null) {
            throw new RuntimeException(
                "Debe seleccionar un motivo de visita"
            );
        }

        if (obj.getUnidad() == null ||
            obj.getUnidad().getId() == null) {
            throw new RuntimeException(
                "Debe seleccionar una unidad residencial"
            );
        }

        if (obj.getVigenteDesde() == null ||
            obj.getVigenteHasta() == null) {
            throw new RuntimeException(
                "Debe indicar el periodo de vigencia"
            );
        }

        if (!obj.getVigenteHasta().isAfter(obj.getVigenteDesde())) {
            throw new RuntimeException(
                "La fecha final debe ser posterior a la fecha inicial"
            );
        }

        List<UsuarioUnidadEntity> relaciones =
            usuarioUnidadRepositorio.findByUsuarioIdAndActivoTrue(usuarioId);

        UsuarioUnidadEntity relacion = relaciones.stream()
            .filter(uu -> uu.getUnidad().getId()
                .equals(obj.getUnidad().getId()))
            .filter(uu -> Boolean.TRUE.equals(uu.getUnidad().getActivo()))
            .findFirst()
            .orElseThrow(() -> new RuntimeException(
                "No tienes autorización para registrar visitas en esta unidad"
            ));

        if (!Boolean.TRUE.equals(relacion.getUsuario().getActivo())) {
            throw new RuntimeException(
                "El usuario se encuentra inactivo"
            );
        }

        TipoVisitaEntity tipo = tipoVisitaRepositorio
            .findActivoById(obj.getTipoVisita().getId())
            .orElseThrow(() -> new RuntimeException(
                "El tipo de visita seleccionado no existe o está inactivo"
            ));

        EstadoVisitaEntity estado = estadoVisitaRepositorio
            .findActivoByCodigo("PREAUTORIZADA")
            .orElseThrow(() -> new RuntimeException(
                "No se encuentra configurado el estado PREAUTORIZADA"
            ));

        obj.setCodigo(
            "VIS-" + UUID.randomUUID()
                .toString().substring(0, 8).toUpperCase()
        );

        obj.setAutorizadoPor(relacion.getUsuario());
        obj.setUnidad(relacion.getUnidad());
        obj.setTipoVisita(tipo);
        obj.setEstadoVisita(estado);
        obj.setCodigoAcceso(null);

        LocalDateTime ahora = LocalDateTime.now();

        obj.setCreadoEn(ahora);
        obj.setActualizadoEn(ahora);

        return repositorio.save(obj);
    }


    @Override
    public VisitaEntity update(VisitaEntity obj, Long id) {
        VisitaEntity objVisita = repositorio.findById(id).get();
        BeanUtils.copyProperties(obj, objVisita);
        return repositorio.save(objVisita);
    }

    @Override
    public VisitaEntity delete(Long id) {
        return null;
    }

    @Override
    public VisitaEntity enable(Long id) {
        return null;
    }


    // =====================================================
    // HU-ACC-02: GENERAR CODIGO DE ACCESO
    // =====================================================

    @Override
    @Transactional
    public VisitaEntity generarCodigoAcceso(
        Long visitaId,
        Long usuarioId
    ) {

        VisitaEntity visita = repositorio
            .findDetalleByIdAndUsuario(visitaId, usuarioId)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "No se encontró la visita o no tienes autorización para consultarla"
            ));

        if (visita.getEstadoVisita() == null ||
            !"PREAUTORIZADA".equals(
                visita.getEstadoVisita().getCodigo()
            )) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Solo se pueden generar códigos para visitas preautorizadas"
            );
        }

        LocalDateTime ahora = LocalDateTime.now();

        if (visita.getVigenteDesde() == null ||
            visita.getVigenteHasta() == null ||
            ahora.isBefore(visita.getVigenteDesde()) ||
            !ahora.isBefore(visita.getVigenteHasta())) {

            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "La visita no se encuentra dentro de su periodo de vigencia"
            );
        }

        if (visita.getCodigoAcceso() == null ||
            visita.getCodigoAcceso().isBlank()) {

            String codigo = UUID.randomUUID()
                .toString()
                .replace("-", "")
                .substring(0, 8)
                .toUpperCase();

            visita.setCodigoAcceso(
                "VIS-" + codigo.substring(0, 4)
                + "-" + codigo.substring(4, 8)
            );
        }

        visita.setActualizadoEn(ahora);

        return repositorio.save(visita);
    }


    // =====================================================
    // HU-ACC-03: VALIDAR QR, CODIGO, DNI O VISITA
    // =====================================================

    @Override
    @Transactional
    public Map<String, Object> validarAcceso(
        String identificador,
        String tipoIdentificador,
        Long porteroId
    ) {

        UsuarioPerfilEntity portero = usuarioPerfilRepositorio
            .findById(porteroId)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "No se encontró el usuario portero"
            ));

        if (!Boolean.TRUE.equals(portero.getActivo())) {
            throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "El usuario se encuentra inactivo"
            );
        }

        String tipo = tipoIdentificador == null
            ? ""
            : tipoIdentificador.trim().toUpperCase();

        String valor = identificador == null
            ? ""
            : identificador.trim();

        if (valor.isBlank()) {
            return guardarDecision(
                null, portero, valor, tipo,
                false, "Debe ingresar un identificador"
            );
        }

        if (!List.of("QR", "CODIGO", "DNI", "VISITA_ID")
                .contains(tipo)) {
            return guardarDecision(
                null, portero, valor, tipo,
                false, "Tipo de identificador no válido"
            );
        }

        VisitaEntity visita = null;

        // Buscar por QR o código de acceso
        if ("QR".equals(tipo) || "CODIGO".equals(tipo)) {

            visita = repositorio
                .findByCodigoAcceso(valor)
                .orElse(null);
        }

        // Buscar por DNI
        else if ("DNI".equals(tipo)) {

            List<VisitaEntity> visitas =
                repositorio.findByDocumentoVisitante(valor);

            if (visitas.size() > 1) {
                return guardarDecision(
                    null, portero, valor, tipo,
                    false,
                    "Se encontraron varias visitas con este documento. Seleccione la visita correspondiente."
                );
            }

            if (visitas.size() == 1) {
                visita = visitas.get(0);
            }
        }

        // Buscar por ID de visita seleccionada
        else if ("VISITA_ID".equals(tipo)) {

            try {
                Long visitaId = Long.valueOf(valor);
                visita = repositorio.findById(visitaId).orElse(null);

            } catch (NumberFormatException e) {
                return guardarDecision(
                    null, portero, valor, tipo,
                    false, "El identificador de visita no es válido"
                );
            }
        }

        if (visita == null) {
            return guardarDecision(
                null, portero, valor, tipo,
                false, "No se encontró una autorización para el identificador ingresado"
            );
        }

        String estado = visita.getEstadoVisita() == null
            ? ""
            : visita.getEstadoVisita().getCodigo();

        // Verificar estado de la autorización
        if ("CANCELADA".equals(estado)) {
            return guardarDecision(
                visita, portero, valor, tipo,
                false, "La autorización fue cancelada o revocada"
            );
        }

        if ("VENCIDA".equals(estado)) {
            return guardarDecision(
                visita, portero, valor, tipo,
                false, "La autorización se encuentra vencida"
            );
        }

        if ("INGRESADA".equals(estado)) {
            return guardarDecision(
                visita, portero, valor, tipo,
                false, "El visitante ya registró su ingreso"
            );
        }

        if ("FINALIZADA".equals(estado)) {
            return guardarDecision(
                visita, portero, valor, tipo,
                false, "La visita ya fue finalizada"
            );
        }

        if (!"PREAUTORIZADA".equals(estado)) {
            return guardarDecision(
                visita, portero, valor, tipo,
                false, "La visita no tiene una autorización válida"
            );
        }

        // Verificar vigencia
        LocalDateTime ahora = LocalDateTime.now();

        if (visita.getVigenteDesde() == null ||
            visita.getVigenteHasta() == null) {
            return guardarDecision(
                visita, portero, valor, tipo,
                false, "La autorización no tiene un periodo de vigencia válido"
            );
        }

        if (ahora.isBefore(visita.getVigenteDesde())) {
            return guardarDecision(
                visita, portero, valor, tipo,
                false, "La autorización todavía no se encuentra vigente"
            );
        }

        if (!ahora.isBefore(visita.getVigenteHasta())) {
            return guardarDecision(
                visita, portero, valor, tipo,
                false, "La autorización ha expirado"
            );
        }

        // Verificar si ya existe un ingreso sin salida
        AccesoVisitaEntity ingresoActivo =
            accesoVisitaRepositorio
                .findIngresoActivo(visita.getId())
                .orElse(null);

        if (ingresoActivo != null) {
            return guardarDecision(
                visita, portero, valor, tipo,
                false, "El visitante ya se encuentra dentro del condominio"
            );
        }

        return guardarDecision(
            visita, portero, valor, tipo,
            true, "Autorización vigente. Puede registrar el ingreso."
        );
    }


    // =====================================================
    // GUARDAR DECISION DEL PORTERO
    // =====================================================

    private Map<String, Object> guardarDecision(
        VisitaEntity visita,
        UsuarioPerfilEntity portero,
        String identificador,
        String tipo,
        boolean permitido,
        String motivo
    ) {

        DecisionAccesoEntity decision = DecisionAccesoEntity.builder()
            .visita(visita)
            .portero(portero)
            .identificadorIngresado(identificador)
            .tipoIdentificador(tipo.isBlank() ? "DESCONOCIDO" : tipo)
            .resultado(permitido ? "PERMITIDO" : "RECHAZADO")
            .motivo(motivo)
            .fechaDecision(LocalDateTime.now())
            .build();

        decisionAccesoRepositorio.save(decision);

        Map<String, Object> respuesta = new HashMap<>();

        respuesta.put("autorizado", permitido);
        respuesta.put("resultado",
            permitido ? "PERMITIDO" : "RECHAZADO");
        respuesta.put("mensaje", motivo);

        if (visita != null) {
            respuesta.put("visitaId", visita.getId());
            respuesta.put("codigo", visita.getCodigo());
            respuesta.put("nombreVisitante", visita.getNombreVisitante());
            respuesta.put("documentoVisitante",
                visita.getDocumentoVisitante());
            respuesta.put("vigenteDesde", visita.getVigenteDesde());
            respuesta.put("vigenteHasta", visita.getVigenteHasta());
        }

        return respuesta;
    }


    // =====================================================
    // HU-ACC-03: REGISTRAR INGRESO CONFIRMADO
    // =====================================================

    @Override
    @Transactional
    public VisitaEntity registrarIngreso(
        Long visitaId,
        Long porteroId,
        String observacion
    ) {

        UsuarioPerfilEntity portero = usuarioPerfilRepositorio
            .findById(porteroId)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "No se encontró el usuario portero"
            ));

        if (!Boolean.TRUE.equals(portero.getActivo())) {
            throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "El usuario se encuentra inactivo"
            );
        }

        VisitaEntity visita = repositorio.findById(visitaId)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "No se encontró la visita"
            ));

        if (visita.getEstadoVisita() == null ||
            !"PREAUTORIZADA".equals(
                visita.getEstadoVisita().getCodigo()
            )) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "La visita ya no se encuentra preautorizada"
            );
        }

        LocalDateTime ahora = LocalDateTime.now();

        if (visita.getVigenteDesde() == null ||
            visita.getVigenteHasta() == null ||
            ahora.isBefore(visita.getVigenteDesde()) ||
            !ahora.isBefore(visita.getVigenteHasta())) {

            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "La autorización no se encuentra vigente"
            );
        }

        if (accesoVisitaRepositorio
                .findIngresoActivo(visitaId).isPresent()) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "El visitante ya tiene un ingreso activo"
            );
        }

        // Registrar el movimiento real de ingreso
        AccesoVisitaEntity acceso = AccesoVisitaEntity.builder()
            .visita(visita)
            .ingresoRegistradoPor(portero)
            .fechaIngreso(ahora)
            .observacionIngreso(observacion)
            .creadoEn(ahora)
            .build();

        accesoVisitaRepositorio.save(acceso);

        // Cambiar estado de la visita a INGRESADA
        EstadoVisitaEntity estadoIngresada =
            estadoVisitaRepositorio
                .findActivoByCodigo("INGRESADA")
                .orElseThrow(() -> new RuntimeException(
                    "No se encuentra configurado el estado INGRESADA"
                ));

        visita.setEstadoVisita(estadoIngresada);
        visita.setActualizadoEn(ahora);

        return repositorio.save(visita);
    }
	    
	 // =====================================================
	 // HU-ACC-03: REGISTRAR SALIDA DEL VISITANTE
	 // =====================================================
	
	 @Override
	 @Transactional
	 public VisitaEntity registrarSalida(
	     Long visitaId,
	     Long porteroId,
	     String observacion
	 ) {
	
	     // 1. Obtener portero
	     UsuarioPerfilEntity portero = usuarioPerfilRepositorio
	         .findById(porteroId)
	         .orElseThrow(() -> new ResponseStatusException(
	             HttpStatus.NOT_FOUND,
	             "No se encontró el usuario portero"
	         ));
	
	     if (!Boolean.TRUE.equals(portero.getActivo())) {
	         throw new ResponseStatusException(
	             HttpStatus.FORBIDDEN,
	             "El usuario se encuentra inactivo"
	         );
	     }
	
	     // 2. Buscar visita
	     VisitaEntity visita = repositorio.findById(visitaId)
	         .orElseThrow(() -> new ResponseStatusException(
	             HttpStatus.NOT_FOUND,
	             "No se encontró la visita"
	         ));
	
	     // 3. Verificar que la visita esté INGRESADA
	     if (visita.getEstadoVisita() == null ||
	         !"INGRESADA".equals(
	             visita.getEstadoVisita().getCodigo()
	         )) {
	
	         throw new ResponseStatusException(
	             HttpStatus.BAD_REQUEST,
	             "La visita no se encuentra en estado INGRESADA"
	         );
	     }
	
	     // 4. Buscar el ingreso que todavía no tiene salida
	     AccesoVisitaEntity acceso = accesoVisitaRepositorio
	         .findIngresoActivo(visitaId)
	         .orElseThrow(() -> new ResponseStatusException(
	             HttpStatus.BAD_REQUEST,
	             "No existe un ingreso activo para esta visita"
	         ));
	
	     LocalDateTime ahora = LocalDateTime.now();
	
	     // 5. Registrar salida
	     acceso.setFechaSalida(ahora);
	     acceso.setSalidaRegistradaPor(portero);
	     acceso.setObservacionSalida(observacion);
	
	     accesoVisitaRepositorio.save(acceso);
	
	     // 6. Cambiar estado de la visita a FINALIZADA
	     EstadoVisitaEntity estadoFinalizada =
	         estadoVisitaRepositorio
	             .findActivoByCodigo("FINALIZADA")
	             .orElseThrow(() -> new ResponseStatusException(
	                 HttpStatus.INTERNAL_SERVER_ERROR,
	                 "No se encuentra configurado el estado FINALIZADA"
	             ));
	
	     visita.setEstadoVisita(estadoFinalizada);
	     visita.setActualizadoEn(ahora);
	
	     return repositorio.save(visita);
	 }

}
