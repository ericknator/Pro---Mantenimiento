package pe.com.promantenimineto.service.impl;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import org.springframework.beans.BeanUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import pe.com.promantenimineto.entity.EstadoVisitaEntity;
import pe.com.promantenimineto.entity.TipoVisitaEntity;
import pe.com.promantenimineto.entity.UsuarioUnidadEntity;
import pe.com.promantenimineto.entity.VisitaEntity;
import pe.com.promantenimineto.repository.EstadoVisitaRepository;
import pe.com.promantenimineto.repository.TipoVisitaRepository;
import pe.com.promantenimineto.repository.UsuarioUnidadRepository;
import pe.com.promantenimineto.repository.VisitaRepository;
import pe.com.promantenimineto.service.VisitaService;

@Service
public class VisitaServiceImpl implements VisitaService{

    @Autowired
    private VisitaRepository repositorio;
    @Autowired
    private UsuarioUnidadRepository usuarioUnidadRepositorio;

    @Autowired
    private TipoVisitaRepository tipoVisitaRepositorio;

    @Autowired
    private EstadoVisitaRepository estadoVisitaRepositorio;
    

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
    @Transactional
    public VisitaEntity add(VisitaEntity obj, Long usuarioId) {

        // 1. Validar datos obligatorios
        if (obj.getNombreVisitante() == null || obj.getNombreVisitante().isBlank()) {
            throw new RuntimeException("El nombre del visitante es obligatorio");
        }
        if (obj.getDocumentoVisitante() == null || obj.getDocumentoVisitante().isBlank()) {
        	    throw new RuntimeException("El documento del visitante es obligatorio");
        	}

        if (obj.getTipoVisita() == null || obj.getTipoVisita().getId() == null) {
            throw new RuntimeException("Debe seleccionar un motivo de visita");
        }

        if (obj.getUnidad() == null || obj.getUnidad().getId() == null) {
            throw new RuntimeException("Debe seleccionar una unidad residencial");
        }

        if (obj.getVigenteDesde() == null || obj.getVigenteHasta() == null) {
            throw new RuntimeException("Debe indicar el periodo de vigencia");
        }

        // 2. Validar periodo
        if (!obj.getVigenteHasta().isAfter(obj.getVigenteDesde())) {
            throw new RuntimeException(
                "La fecha final debe ser posterior a la fecha inicial"
            );
        }

        // 3. Verificar que el usuario tenga autorización sobre la unidad
        List<UsuarioUnidadEntity> relaciones =
            usuarioUnidadRepositorio.findByUsuarioIdAndActivoTrue(usuarioId);

        UsuarioUnidadEntity relacion = relaciones.stream()
            .filter(uu -> uu.getUnidad().getId().equals(obj.getUnidad().getId()))
            .filter(uu -> Boolean.TRUE.equals(uu.getUnidad().getActivo()))
            .findFirst()
            .orElseThrow(() -> new RuntimeException(
                "No tienes autorización para registrar visitas en esta unidad"
            ));

        if (!Boolean.TRUE.equals(relacion.getUsuario().getActivo())) {
            throw new RuntimeException("El usuario se encuentra inactivo");
        }

        // 4. Obtener tipo de visita activo
        TipoVisitaEntity tipo = tipoVisitaRepositorio
            .findActivoById(obj.getTipoVisita().getId())
            .orElseThrow(() -> new RuntimeException(
                "El tipo de visita seleccionado no existe o está inactivo"
            ));

        // 5. Obtener estado inicial
        EstadoVisitaEntity estado = estadoVisitaRepositorio
            .findActivoByCodigo("PREAUTORIZADA")
            .orElseThrow(() -> new RuntimeException(
                "No se encuentra configurado el estado PREAUTORIZADA"
            ));

        // 6. Asignar información de la autorización
        obj.setCodigo("VIS-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        obj.setAutorizadoPor(relacion.getUsuario());
        obj.setUnidad(relacion.getUnidad());
        obj.setTipoVisita(tipo);
        obj.setEstadoVisita(estado);
        obj.setCodigoAcceso(null);

        LocalDateTime ahora = LocalDateTime.now();
        obj.setCreadoEn(ahora);
        obj.setActualizadoEn(ahora);

        // 7. Registrar autorización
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
    
    
    @Override
    @Transactional
    public VisitaEntity generarCodigoAcceso(Long visitaId, Long usuarioId) {

        // 1. Buscar la visita y verificar que pertenezca al residente
        VisitaEntity visita = repositorio
                .findDetalleByIdAndUsuario(visitaId, usuarioId)
                .orElseThrow(() -> new RuntimeException( "No se encontró la visita o no tienes autorización para consultarla"));

        // 2. Validar estado de la visita
        if (visita.getEstadoVisita() == null || !"PREAUTORIZADA".equals(visita.getEstadoVisita().getCodigo())) {
            throw new RuntimeException( "Solo se pueden generar códigos para visitas preautorizadas");
        }

        // 3. Validar periodo de vigencia
        LocalDateTime ahora = LocalDateTime.now();
        if (visita.getVigenteDesde() == null ||
            visita.getVigenteHasta() == null ||
            ahora.isBefore(visita.getVigenteDesde()) ||
            !ahora.isBefore(visita.getVigenteHasta())) {

            throw new RuntimeException( "La visita no se encuentra dentro de su periodo de vigencia");
        }

        // 4. Generar código de acceso
        if (visita.getCodigoAcceso() == null ||
            visita.getCodigoAcceso().isBlank()) {

            String codigo = UUID.randomUUID()
                    .toString()
                    .replace("-", "")
                    .substring(0, 8)
                    .toUpperCase();

            visita.setCodigoAcceso( "VIS-" + codigo.substring(0, 4) + "-" + codigo.substring(4, 8) );
        }

        // 5. Guardar y devolver la visita
        visita.setActualizadoEn(ahora);

        return repositorio.save(visita);
    }
    
    
}