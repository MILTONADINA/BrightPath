//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_cohort_view_dto.g.dart';

/// RecordBoundaryCohortViewDto
///
/// Properties:
/// * [id]
/// * [cohortKey]
/// * [versionNo]
/// * [calendarVersionId]
/// * [name]
/// * [levelCode]
/// * [capacity]
/// * [status]
/// * [publishedAt]
/// * [classDerivation] - DERIVED: the class of this cohort and academic year exists. SKIPPED_NO_ACTIVE_GRADE_LEVEL: answered by the publication that derived none. NONE: a read found no class
@BuiltValue()
abstract class RecordBoundaryCohortViewDto
    implements
        Built<RecordBoundaryCohortViewDto, RecordBoundaryCohortViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'cohort_key')
  String get cohortKey;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'calendar_version_id')
  String get calendarVersionId;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'level_code')
  String get levelCode;

  @BuiltValueField(wireName: r'capacity')
  num get capacity;

  @BuiltValueField(wireName: r'status')
  RecordBoundaryCohortViewDtoStatusEnum get status;
  // enum statusEnum {  published,  superseded,  };

  @BuiltValueField(wireName: r'published_at')
  String get publishedAt;

  /// DERIVED: the class of this cohort and academic year exists. SKIPPED_NO_ACTIVE_GRADE_LEVEL: answered by the publication that derived none. NONE: a read found no class
  @BuiltValueField(wireName: r'class_derivation')
  RecordBoundaryCohortViewDtoClassDerivationEnum get classDerivation;
  // enum classDerivationEnum {  DERIVED,  SKIPPED_NO_ACTIVE_GRADE_LEVEL,  NONE,  };

  RecordBoundaryCohortViewDto._();

  factory RecordBoundaryCohortViewDto(
          [void updates(RecordBoundaryCohortViewDtoBuilder b)]) =
      _$RecordBoundaryCohortViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryCohortViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryCohortViewDto> get serializer =>
      _$RecordBoundaryCohortViewDtoSerializer();
}

class _$RecordBoundaryCohortViewDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryCohortViewDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryCohortViewDto,
    _$RecordBoundaryCohortViewDto
  ];

  @override
  final String wireName = r'RecordBoundaryCohortViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryCohortViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'cohort_key';
    yield serializers.serialize(
      object.cohortKey,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'calendar_version_id';
    yield serializers.serialize(
      object.calendarVersionId,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'level_code';
    yield serializers.serialize(
      object.levelCode,
      specifiedType: const FullType(String),
    );
    yield r'capacity';
    yield serializers.serialize(
      object.capacity,
      specifiedType: const FullType(num),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(RecordBoundaryCohortViewDtoStatusEnum),
    );
    yield r'published_at';
    yield serializers.serialize(
      object.publishedAt,
      specifiedType: const FullType(String),
    );
    yield r'class_derivation';
    yield serializers.serialize(
      object.classDerivation,
      specifiedType:
          const FullType(RecordBoundaryCohortViewDtoClassDerivationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundaryCohortViewDto object, {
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
    required RecordBoundaryCohortViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'cohort_key':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.cohortKey = valueDes;
          break;
        case r'version_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.versionNo = valueDes;
          break;
        case r'calendar_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.calendarVersionId = valueDes;
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'level_code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.levelCode = valueDes;
          break;
        case r'capacity':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.capacity = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(RecordBoundaryCohortViewDtoStatusEnum),
          ) as RecordBoundaryCohortViewDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'published_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.publishedAt = valueDes;
          break;
        case r'class_derivation':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(RecordBoundaryCohortViewDtoClassDerivationEnum),
          ) as RecordBoundaryCohortViewDtoClassDerivationEnum;
          result.classDerivation = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundaryCohortViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryCohortViewDtoBuilder();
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

class RecordBoundaryCohortViewDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'published')
  static const RecordBoundaryCohortViewDtoStatusEnum published =
      _$recordBoundaryCohortViewDtoStatusEnum_published;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const RecordBoundaryCohortViewDtoStatusEnum superseded =
      _$recordBoundaryCohortViewDtoStatusEnum_superseded;

  static Serializer<RecordBoundaryCohortViewDtoStatusEnum> get serializer =>
      _$recordBoundaryCohortViewDtoStatusEnumSerializer;

  const RecordBoundaryCohortViewDtoStatusEnum._(String name) : super(name);

  static BuiltSet<RecordBoundaryCohortViewDtoStatusEnum> get values =>
      _$recordBoundaryCohortViewDtoStatusEnumValues;
  static RecordBoundaryCohortViewDtoStatusEnum valueOf(String name) =>
      _$recordBoundaryCohortViewDtoStatusEnumValueOf(name);
}

class RecordBoundaryCohortViewDtoClassDerivationEnum extends EnumClass {
  /// DERIVED: the class of this cohort and academic year exists. SKIPPED_NO_ACTIVE_GRADE_LEVEL: answered by the publication that derived none. NONE: a read found no class
  @BuiltValueEnumConst(wireName: r'DERIVED')
  static const RecordBoundaryCohortViewDtoClassDerivationEnum DERIVED =
      _$recordBoundaryCohortViewDtoClassDerivationEnum_DERIVED;

  /// DERIVED: the class of this cohort and academic year exists. SKIPPED_NO_ACTIVE_GRADE_LEVEL: answered by the publication that derived none. NONE: a read found no class
  @BuiltValueEnumConst(wireName: r'SKIPPED_NO_ACTIVE_GRADE_LEVEL')
  static const RecordBoundaryCohortViewDtoClassDerivationEnum
      SKIPPED_NO_ACTIVE_GRADE_LEVEL =
      _$recordBoundaryCohortViewDtoClassDerivationEnum_SKIPPED_NO_ACTIVE_GRADE_LEVEL;

  /// DERIVED: the class of this cohort and academic year exists. SKIPPED_NO_ACTIVE_GRADE_LEVEL: answered by the publication that derived none. NONE: a read found no class
  @BuiltValueEnumConst(wireName: r'NONE')
  static const RecordBoundaryCohortViewDtoClassDerivationEnum NONE =
      _$recordBoundaryCohortViewDtoClassDerivationEnum_NONE;

  static Serializer<RecordBoundaryCohortViewDtoClassDerivationEnum>
      get serializer =>
          _$recordBoundaryCohortViewDtoClassDerivationEnumSerializer;

  const RecordBoundaryCohortViewDtoClassDerivationEnum._(String name)
      : super(name);

  static BuiltSet<RecordBoundaryCohortViewDtoClassDerivationEnum> get values =>
      _$recordBoundaryCohortViewDtoClassDerivationEnumValues;
  static RecordBoundaryCohortViewDtoClassDerivationEnum valueOf(String name) =>
      _$recordBoundaryCohortViewDtoClassDerivationEnumValueOf(name);
}
