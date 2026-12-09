//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/record_boundary_resource_window_dto.dart';
import 'package:brightpath_api/src/model/record_boundary_resource_safety_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_resource_view_dto.g.dart';

/// RecordBoundaryResourceViewDto
///
/// Properties:
/// * [id]
/// * [resourceKey]
/// * [versionNo]
/// * [name]
/// * [resourceKind]
/// * [capacity]
/// * [effectiveFrom]
/// * [availability]
/// * [accessibility]
/// * [safetyAssertions]
/// * [evidenceProvenance]
/// * [status]
/// * [publishedAt]
/// * [reservesCapacity] - Defining a resource never reserves capacity or grants access
@BuiltValue()
abstract class RecordBoundaryResourceViewDto
    implements
        Built<
          RecordBoundaryResourceViewDto,
          RecordBoundaryResourceViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'resource_key')
  String get resourceKey;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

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

  @BuiltValueField(wireName: r'accessibility')
  BuiltList<String> get accessibility;

  @BuiltValueField(wireName: r'safety_assertions')
  BuiltList<RecordBoundaryResourceSafetyViewDto> get safetyAssertions;

  @BuiltValueField(wireName: r'evidence_provenance')
  String get evidenceProvenance;

  @BuiltValueField(wireName: r'status')
  RecordBoundaryResourceViewDtoStatusEnum get status;
  // enum statusEnum {  published,  superseded,  };

  @BuiltValueField(wireName: r'published_at')
  String get publishedAt;

  /// Defining a resource never reserves capacity or grants access
  @BuiltValueField(wireName: r'reserves_capacity')
  bool get reservesCapacity;

  RecordBoundaryResourceViewDto._();

  factory RecordBoundaryResourceViewDto([
    void updates(RecordBoundaryResourceViewDtoBuilder b),
  ]) = _$RecordBoundaryResourceViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryResourceViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryResourceViewDto> get serializer =>
      _$RecordBoundaryResourceViewDtoSerializer();
}

class _$RecordBoundaryResourceViewDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryResourceViewDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryResourceViewDto,
    _$RecordBoundaryResourceViewDto,
  ];

  @override
  final String wireName = r'RecordBoundaryResourceViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryResourceViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'resource_key';
    yield serializers.serialize(
      object.resourceKey,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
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
      specifiedType: const FullType(BuiltList, [
        FullType(RecordBoundaryResourceWindowDto),
      ]),
    );
    yield r'accessibility';
    yield serializers.serialize(
      object.accessibility,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'safety_assertions';
    yield serializers.serialize(
      object.safetyAssertions,
      specifiedType: const FullType(BuiltList, [
        FullType(RecordBoundaryResourceSafetyViewDto),
      ]),
    );
    yield r'evidence_provenance';
    yield serializers.serialize(
      object.evidenceProvenance,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(RecordBoundaryResourceViewDtoStatusEnum),
    );
    yield r'published_at';
    yield serializers.serialize(
      object.publishedAt,
      specifiedType: const FullType(String),
    );
    yield r'reserves_capacity';
    yield serializers.serialize(
      object.reservesCapacity,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundaryResourceViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required RecordBoundaryResourceViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'resource_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.resourceKey = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'resource_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.resourceKind = valueDes;
          break;
        case r'capacity':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.capacity = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveFrom = valueDes;
          break;
        case r'availability':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(RecordBoundaryResourceWindowDto),
                    ]),
                  )
                  as BuiltList<RecordBoundaryResourceWindowDto>;
          result.availability.replace(valueDes);
          break;
        case r'accessibility':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.accessibility.replace(valueDes);
          break;
        case r'safety_assertions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(RecordBoundaryResourceSafetyViewDto),
                    ]),
                  )
                  as BuiltList<RecordBoundaryResourceSafetyViewDto>;
          result.safetyAssertions.replace(valueDes);
          break;
        case r'evidence_provenance':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceProvenance = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundaryResourceViewDtoStatusEnum,
                    ),
                  )
                  as RecordBoundaryResourceViewDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'published_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.publishedAt = valueDes;
          break;
        case r'reserves_capacity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.reservesCapacity = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundaryResourceViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryResourceViewDtoBuilder();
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

class RecordBoundaryResourceViewDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'published')
  static const RecordBoundaryResourceViewDtoStatusEnum published =
      _$recordBoundaryResourceViewDtoStatusEnum_published;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const RecordBoundaryResourceViewDtoStatusEnum superseded =
      _$recordBoundaryResourceViewDtoStatusEnum_superseded;

  static Serializer<RecordBoundaryResourceViewDtoStatusEnum> get serializer =>
      _$recordBoundaryResourceViewDtoStatusEnumSerializer;

  const RecordBoundaryResourceViewDtoStatusEnum._(String name) : super(name);

  static BuiltSet<RecordBoundaryResourceViewDtoStatusEnum> get values =>
      _$recordBoundaryResourceViewDtoStatusEnumValues;
  static RecordBoundaryResourceViewDtoStatusEnum valueOf(String name) =>
      _$recordBoundaryResourceViewDtoStatusEnumValueOf(name);
}
