package pe.com.promantenimineto.repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import pe.com.promantenimineto.entity.VisitaEntity;

public interface VisitaRepository extends JpaRepository<VisitaEntity, Long> {

    @Query("SELECT d FROM VisitaEntity d")
    List<VisitaEntity> findAllCustom();

    @Query("""
        SELECT v
        FROM VisitaEntity v
        WHERE v.autorizadoPor.id = :usuarioId
        ORDER BY v.creadoEn DESC
        """)
    List<VisitaEntity> findByAutorizadoPorId(
        @Param("usuarioId") Long usuarioId
    );

    @Query("""
        SELECT v
        FROM VisitaEntity v
        WHERE v.id = :visitaId
        AND v.autorizadoPor.id = :usuarioId
        """)
    Optional<VisitaEntity> findDetalleByIdAndUsuario(
        @Param("visitaId") Long visitaId,
        @Param("usuarioId") Long usuarioId
    );

    // Buscar autorización mediante el código QR
    Optional<VisitaEntity> findByCodigoAcceso(String codigoAcceso);

    // Buscar autorizaciones mediante el DNI del visitante
    List<VisitaEntity> findByDocumentoVisitante(String documentoVisitante);
    
    @Query("""
    	    SELECT v
    	    FROM VisitaEntity v
    	    WHERE v.vigenteDesde < :finDia
    	    AND v.vigenteHasta > :inicioDia
    	    AND v.estadoVisita.codigo = 'PREAUTORIZADA'
    	    ORDER BY v.vigenteDesde ASC
    	    """)
    	List<VisitaEntity> findVisitasEsperadasHoy(
    	    @Param("inicioDia") LocalDateTime inicioDia,
    	    @Param("finDia") LocalDateTime finDia
    	);
}
