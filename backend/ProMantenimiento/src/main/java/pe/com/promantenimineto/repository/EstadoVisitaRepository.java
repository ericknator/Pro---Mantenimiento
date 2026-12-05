package pe.com.promantenimineto.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import pe.com.promantenimineto.entity.EstadoVisitaEntity;

public interface EstadoVisitaRepository extends JpaRepository<EstadoVisitaEntity, Long> {

    @Query("select d from EstadoVisitaEntity d where d.activo=true")
    List<EstadoVisitaEntity> findAllCustom();
    
    @Query("""
    	    SELECT e
    	    FROM EstadoVisitaEntity e
    	    WHERE e.codigo = :codigo
    	      AND e.activo = true
    	""")
    	Optional<EstadoVisitaEntity> findActivoByCodigo(@Param("codigo") String codigo);

}