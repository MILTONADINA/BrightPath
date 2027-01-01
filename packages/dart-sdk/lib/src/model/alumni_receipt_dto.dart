//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_receipt_dto.g.dart';

/// AlumniReceiptDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [family]
/// * [measureName]
/// * [reasonCode]
/// * [snapshotAt]
/// * [dataDigest]
/// * [status]
/// * [publicationState]
/// * [enteredBy]
/// * [verifiedBy]
@BuiltValue()
abstract class AlumniReceiptDto
    implements Built<AlumniReceiptDto, AlumniReceiptDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'family')
  AlumniReceiptDtoFamilyEnum get family;
  // enum familyEnum {  METRIC_VALUES,  GEOGRAPHY,  };

  @BuiltValueField(wireName: r'measure_name')
  String get measureName;

  @BuiltValueField(wireName: r'reason_code')
  AlumniReceiptDtoReasonCodeEnum get reasonCode;
  // enum reasonCodeEnum {  FIRST_RECORD,  CORRECTION,  REFRESH,  };

  @BuiltValueField(wireName: r'snapshot_at')
  DateTime get snapshotAt;

  @BuiltValueField(wireName: r'data_digest')
  String get dataDigest;

  @BuiltValueField(wireName: r'status')
  AlumniReceiptDtoStatusEnum get status;
  // enum statusEnum {  ENTERED,  VERIFIED,  SUBMITTED,  PUBLISHED,  };

  @BuiltValueField(wireName: r'publication_state')
  String? get publicationState;

  @BuiltValueField(wireName: r'entered_by')
  String get enteredBy;

  @BuiltValueField(wireName: r'verified_by')
  String? get verifiedBy;

  AlumniReceiptDto._();

  factory AlumniReceiptDto([void updates(AlumniReceiptDtoBuilder b)]) =
      _$AlumniReceiptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniReceiptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniReceiptDto> get serializer =>
      _$AlumniReceiptDtoSerializer();
}

class _$AlumniReceiptDtoSerializer
    implements PrimitiveSerializer<AlumniReceiptDto> {
  @override
  final Iterable<Type> types = const [AlumniReceiptDto, _$AlumniReceiptDto];

  @override
  final String wireName = r'AlumniReceiptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniReceiptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'family';
    yield serializers.serialize(
      object.family,
      specifiedType: const FullType(AlumniReceiptDtoFamilyEnum),
    );
    yield r'measure_name';
    yield serializers.serialize(
      object.measureName,
      specifiedType: const FullType(String),
    );
    yield r'reason_code';
    yield serializers.serialize(
      object.reasonCode,
      specifiedType: const FullType(AlumniReceiptDtoReasonCodeEnum),
    );
    yield r'snapshot_at';
    yield serializers.serialize(
      object.snapshotAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'data_digest';
    yield serializers.serialize(
      object.dataDigest,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(AlumniReceiptDtoStatusEnum),
    );
    yield r'publication_state';
    yield object.publicationState == null
        ? null
        : serializers.serialize(
            object.publicationState,
            specifiedType: const FullType.nullable(String),
          );
    yield r'entered_by';
    yield serializers.serialize(
      object.enteredBy,
      specifiedType: const FullType(String),
    );
    yield r'verified_by';
    yield object.verifiedBy == null
        ? null
        : serializers.serialize(
            object.verifiedBy,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniReceiptDto object, {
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
    required AlumniReceiptDtoBuilder result,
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
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'family':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AlumniReceiptDtoFamilyEnum),
          ) as AlumniReceiptDtoFamilyEnum;
          result.family = valueDes;
          break;
        case r'measure_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.measureName = valueDes;
          break;
        case r'reason_code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AlumniReceiptDtoReasonCodeEnum),
          ) as AlumniReceiptDtoReasonCodeEnum;
          result.reasonCode = valueDes;
          break;
        case r'snapshot_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.snapshotAt = valueDes;
          break;
        case r'data_digest':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.dataDigest = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AlumniReceiptDtoStatusEnum),
          ) as AlumniReceiptDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'publication_state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.publicationState = valueDes;
          break;
        case r'entered_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.enteredBy = valueDes;
          break;
        case r'verified_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.verifiedBy = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniReceiptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniReceiptDtoBuilder();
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

class AlumniReceiptDtoFamilyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'METRIC_VALUES')
  static const AlumniReceiptDtoFamilyEnum METRIC_VALUES =
      _$alumniReceiptDtoFamilyEnum_METRIC_VALUES;
  @BuiltValueEnumConst(wireName: r'GEOGRAPHY')
  static const AlumniReceiptDtoFamilyEnum GEOGRAPHY =
      _$alumniReceiptDtoFamilyEnum_GEOGRAPHY;

  static Serializer<AlumniReceiptDtoFamilyEnum> get serializer =>
      _$alumniReceiptDtoFamilyEnumSerializer;

  const AlumniReceiptDtoFamilyEnum._(String name) : super(name);

  static BuiltSet<AlumniReceiptDtoFamilyEnum> get values =>
      _$alumniReceiptDtoFamilyEnumValues;
  static AlumniReceiptDtoFamilyEnum valueOf(String name) =>
      _$alumniReceiptDtoFamilyEnumValueOf(name);
}

class AlumniReceiptDtoReasonCodeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'FIRST_RECORD')
  static const AlumniReceiptDtoReasonCodeEnum FIRST_RECORD =
      _$alumniReceiptDtoReasonCodeEnum_FIRST_RECORD;
  @BuiltValueEnumConst(wireName: r'CORRECTION')
  static const AlumniReceiptDtoReasonCodeEnum CORRECTION =
      _$alumniReceiptDtoReasonCodeEnum_CORRECTION;
  @BuiltValueEnumConst(wireName: r'REFRESH')
  static const AlumniReceiptDtoReasonCodeEnum REFRESH =
      _$alumniReceiptDtoReasonCodeEnum_REFRESH;

  static Serializer<AlumniReceiptDtoReasonCodeEnum> get serializer =>
      _$alumniReceiptDtoReasonCodeEnumSerializer;

  const AlumniReceiptDtoReasonCodeEnum._(String name) : super(name);

  static BuiltSet<AlumniReceiptDtoReasonCodeEnum> get values =>
      _$alumniReceiptDtoReasonCodeEnumValues;
  static AlumniReceiptDtoReasonCodeEnum valueOf(String name) =>
      _$alumniReceiptDtoReasonCodeEnumValueOf(name);
}

class AlumniReceiptDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ENTERED')
  static const AlumniReceiptDtoStatusEnum ENTERED =
      _$alumniReceiptDtoStatusEnum_ENTERED;
  @BuiltValueEnumConst(wireName: r'VERIFIED')
  static const AlumniReceiptDtoStatusEnum VERIFIED =
      _$alumniReceiptDtoStatusEnum_VERIFIED;
  @BuiltValueEnumConst(wireName: r'SUBMITTED')
  static const AlumniReceiptDtoStatusEnum SUBMITTED =
      _$alumniReceiptDtoStatusEnum_SUBMITTED;
  @BuiltValueEnumConst(wireName: r'PUBLISHED')
  static const AlumniReceiptDtoStatusEnum PUBLISHED =
      _$alumniReceiptDtoStatusEnum_PUBLISHED;

  static Serializer<AlumniReceiptDtoStatusEnum> get serializer =>
      _$alumniReceiptDtoStatusEnumSerializer;

  const AlumniReceiptDtoStatusEnum._(String name) : super(name);

  static BuiltSet<AlumniReceiptDtoStatusEnum> get values =>
      _$alumniReceiptDtoStatusEnumValues;
  static AlumniReceiptDtoStatusEnum valueOf(String name) =>
      _$alumniReceiptDtoStatusEnumValueOf(name);
}
