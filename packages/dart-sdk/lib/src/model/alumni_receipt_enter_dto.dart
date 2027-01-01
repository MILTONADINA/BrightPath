//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_receipt_enter_dto.g.dart';

/// AlumniReceiptEnterDto
///
/// Properties:
/// * [organizationId]
/// * [intentId] - One per act and content
/// * [family]
/// * [definitionId] - Picked from the measure list
/// * [reasonCode]
@BuiltValue()
abstract class AlumniReceiptEnterDto
    implements Built<AlumniReceiptEnterDto, AlumniReceiptEnterDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// One per act and content
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'family')
  AlumniReceiptEnterDtoFamilyEnum get family;
  // enum familyEnum {  METRIC_VALUES,  GEOGRAPHY,  };

  /// Picked from the measure list
  @BuiltValueField(wireName: r'definition_id')
  String get definitionId;

  @BuiltValueField(wireName: r'reason_code')
  AlumniReceiptEnterDtoReasonCodeEnum get reasonCode;
  // enum reasonCodeEnum {  FIRST_RECORD,  CORRECTION,  REFRESH,  };

  AlumniReceiptEnterDto._();

  factory AlumniReceiptEnterDto(
      [void updates(AlumniReceiptEnterDtoBuilder b)]) = _$AlumniReceiptEnterDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniReceiptEnterDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniReceiptEnterDto> get serializer =>
      _$AlumniReceiptEnterDtoSerializer();
}

class _$AlumniReceiptEnterDtoSerializer
    implements PrimitiveSerializer<AlumniReceiptEnterDto> {
  @override
  final Iterable<Type> types = const [
    AlumniReceiptEnterDto,
    _$AlumniReceiptEnterDto
  ];

  @override
  final String wireName = r'AlumniReceiptEnterDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniReceiptEnterDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'family';
    yield serializers.serialize(
      object.family,
      specifiedType: const FullType(AlumniReceiptEnterDtoFamilyEnum),
    );
    yield r'definition_id';
    yield serializers.serialize(
      object.definitionId,
      specifiedType: const FullType(String),
    );
    yield r'reason_code';
    yield serializers.serialize(
      object.reasonCode,
      specifiedType: const FullType(AlumniReceiptEnterDtoReasonCodeEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniReceiptEnterDto object, {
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
    required AlumniReceiptEnterDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'family':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AlumniReceiptEnterDtoFamilyEnum),
          ) as AlumniReceiptEnterDtoFamilyEnum;
          result.family = valueDes;
          break;
        case r'definition_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.definitionId = valueDes;
          break;
        case r'reason_code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AlumniReceiptEnterDtoReasonCodeEnum),
          ) as AlumniReceiptEnterDtoReasonCodeEnum;
          result.reasonCode = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniReceiptEnterDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniReceiptEnterDtoBuilder();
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

class AlumniReceiptEnterDtoFamilyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'METRIC_VALUES')
  static const AlumniReceiptEnterDtoFamilyEnum METRIC_VALUES =
      _$alumniReceiptEnterDtoFamilyEnum_METRIC_VALUES;
  @BuiltValueEnumConst(wireName: r'GEOGRAPHY')
  static const AlumniReceiptEnterDtoFamilyEnum GEOGRAPHY =
      _$alumniReceiptEnterDtoFamilyEnum_GEOGRAPHY;

  static Serializer<AlumniReceiptEnterDtoFamilyEnum> get serializer =>
      _$alumniReceiptEnterDtoFamilyEnumSerializer;

  const AlumniReceiptEnterDtoFamilyEnum._(String name) : super(name);

  static BuiltSet<AlumniReceiptEnterDtoFamilyEnum> get values =>
      _$alumniReceiptEnterDtoFamilyEnumValues;
  static AlumniReceiptEnterDtoFamilyEnum valueOf(String name) =>
      _$alumniReceiptEnterDtoFamilyEnumValueOf(name);
}

class AlumniReceiptEnterDtoReasonCodeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'FIRST_RECORD')
  static const AlumniReceiptEnterDtoReasonCodeEnum FIRST_RECORD =
      _$alumniReceiptEnterDtoReasonCodeEnum_FIRST_RECORD;
  @BuiltValueEnumConst(wireName: r'CORRECTION')
  static const AlumniReceiptEnterDtoReasonCodeEnum CORRECTION =
      _$alumniReceiptEnterDtoReasonCodeEnum_CORRECTION;
  @BuiltValueEnumConst(wireName: r'REFRESH')
  static const AlumniReceiptEnterDtoReasonCodeEnum REFRESH =
      _$alumniReceiptEnterDtoReasonCodeEnum_REFRESH;

  static Serializer<AlumniReceiptEnterDtoReasonCodeEnum> get serializer =>
      _$alumniReceiptEnterDtoReasonCodeEnumSerializer;

  const AlumniReceiptEnterDtoReasonCodeEnum._(String name) : super(name);

  static BuiltSet<AlumniReceiptEnterDtoReasonCodeEnum> get values =>
      _$alumniReceiptEnterDtoReasonCodeEnumValues;
  static AlumniReceiptEnterDtoReasonCodeEnum valueOf(String name) =>
      _$alumniReceiptEnterDtoReasonCodeEnumValueOf(name);
}
