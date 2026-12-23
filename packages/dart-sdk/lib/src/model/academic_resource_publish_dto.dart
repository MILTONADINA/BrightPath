//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/record_boundary_resource_safety_dto.dart';
import 'package:brightpath_api/src/model/record_boundary_resource_window_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_resource_publish_dto.g.dart';

/// AcademicResourcePublishDto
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
/// * [facilityId] - Room record (facility) of this school that timetables book. Omitted on a superseding edit, the current link is kept; a link cannot be removed.
@BuiltValue()
abstract class AcademicResourcePublishDto
    implements
        Built<AcademicResourcePublishDto, AcademicResourcePublishDtoBuilder> {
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

  /// Room record (facility) of this school that timetables book. Omitted on a superseding edit, the current link is kept; a link cannot be removed.
  @BuiltValueField(wireName: r'facility_id')
  String? get facilityId;

  AcademicResourcePublishDto._();

  factory AcademicResourcePublishDto(
          [void updates(AcademicResourcePublishDtoBuilder b)]) =
      _$AcademicResourcePublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicResourcePublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicResourcePublishDto> get serializer =>
      _$AcademicResourcePublishDtoSerializer();
}

class _$AcademicResourcePublishDtoSerializer
    implements PrimitiveSerializer<AcademicResourcePublishDto> {
  @override
  final Iterable<Type> types = const [
    AcademicResourcePublishDto,
    _$AcademicResourcePublishDto
  ];

  @override
  final String wireName = r'AcademicResourcePublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicResourcePublishDto object, {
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
    AcademicResourcePublishDto object, {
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
    required AcademicResourcePublishDtoBuilder result,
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
  AcademicResourcePublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicResourcePublishDtoBuilder();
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
