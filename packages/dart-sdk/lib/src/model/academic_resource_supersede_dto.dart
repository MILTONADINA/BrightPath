//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/record_boundary_resource_safety_dto.dart';
import 'package:brightpath_api/src/model/record_boundary_resource_window_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_resource_supersede_dto.g.dart';

/// AcademicResourceSupersedeDto
///
/// Properties:
/// * [intentId] - Client intent; a retry returns the same version
/// * [name]
/// * [resourceKind]
/// * [capacity]
/// * [effectiveFrom]
/// * [availability]
/// * [accessibility] - Declared accessibility attribute codes
/// * [safetyAssertions]
/// * [evidenceProvenance] - Where the declared values come from
/// * [baseVersionNo] - Version number the editor reviewed
/// * [facilityId] - Room record (facility) of this school that timetables book. Omitted on a superseding edit, the current link is kept; a link cannot be removed.
@BuiltValue()
abstract class AcademicResourceSupersedeDto
    implements
        Built<AcademicResourceSupersedeDto,
            AcademicResourceSupersedeDtoBuilder> {
  /// Client intent; a retry returns the same version
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'resource_kind')
  String get resourceKind;

  @BuiltValueField(wireName: r'capacity')
  num get capacity;

  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  @BuiltValueField(wireName: r'availability')
  BuiltList<RecordBoundaryResourceWindowDto> get availability;

  /// Declared accessibility attribute codes
  @BuiltValueField(wireName: r'accessibility')
  BuiltList<String> get accessibility;

  @BuiltValueField(wireName: r'safety_assertions')
  BuiltList<RecordBoundaryResourceSafetyDto> get safetyAssertions;

  /// Where the declared values come from
  @BuiltValueField(wireName: r'evidence_provenance')
  String get evidenceProvenance;

  /// Version number the editor reviewed
  @BuiltValueField(wireName: r'base_version_no')
  num get baseVersionNo;

  /// Room record (facility) of this school that timetables book. Omitted on a superseding edit, the current link is kept; a link cannot be removed.
  @BuiltValueField(wireName: r'facility_id')
  String? get facilityId;

  AcademicResourceSupersedeDto._();

  factory AcademicResourceSupersedeDto(
          [void updates(AcademicResourceSupersedeDtoBuilder b)]) =
      _$AcademicResourceSupersedeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicResourceSupersedeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicResourceSupersedeDto> get serializer =>
      _$AcademicResourceSupersedeDtoSerializer();
}

class _$AcademicResourceSupersedeDtoSerializer
    implements PrimitiveSerializer<AcademicResourceSupersedeDto> {
  @override
  final Iterable<Type> types = const [
    AcademicResourceSupersedeDto,
    _$AcademicResourceSupersedeDto
  ];

  @override
  final String wireName = r'AcademicResourceSupersedeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicResourceSupersedeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'resource_kind';
    yield serializers.serialize(
      object.resourceKind,
      specifiedType: const FullType(String),
    );
    yield r'capacity';
    yield serializers.serialize(
      object.capacity,
      specifiedType: const FullType(num),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    yield r'availability';
    yield serializers.serialize(
      object.availability,
      specifiedType: const FullType(
          BuiltList, [FullType(RecordBoundaryResourceWindowDto)]),
    );
    yield r'accessibility';
    yield serializers.serialize(
      object.accessibility,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'safety_assertions';
    yield serializers.serialize(
      object.safetyAssertions,
      specifiedType: const FullType(
          BuiltList, [FullType(RecordBoundaryResourceSafetyDto)]),
    );
    yield r'evidence_provenance';
    yield serializers.serialize(
      object.evidenceProvenance,
      specifiedType: const FullType(String),
    );
    yield r'base_version_no';
    yield serializers.serialize(
      object.baseVersionNo,
      specifiedType: const FullType(num),
    );
    if (object.facilityId != null) {
      yield r'facility_id';
      yield serializers.serialize(
        object.facilityId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicResourceSupersedeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AcademicResourceSupersedeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'resource_kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.resourceKind = valueDes;
          break;
        case r'capacity':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.capacity = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectiveFrom = valueDes;
          break;
        case r'availability':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(RecordBoundaryResourceWindowDto)]),
          ) as BuiltList<RecordBoundaryResourceWindowDto>;
          result.availability.replace(valueDes);
          break;
        case r'accessibility':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.accessibility.replace(valueDes);
          break;
        case r'safety_assertions':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(RecordBoundaryResourceSafetyDto)]),
          ) as BuiltList<RecordBoundaryResourceSafetyDto>;
          result.safetyAssertions.replace(valueDes);
          break;
        case r'evidence_provenance':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceProvenance = valueDes;
          break;
        case r'base_version_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.baseVersionNo = valueDes;
          break;
        case r'facility_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.facilityId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicResourceSupersedeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicResourceSupersedeDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
