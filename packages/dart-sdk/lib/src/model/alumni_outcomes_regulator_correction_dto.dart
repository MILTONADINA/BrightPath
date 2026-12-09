//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_outcomes_regulator_correction_dto.g.dart';

/// AlumniOutcomesRegulatorCorrectionDto
///
/// Properties:
/// * [organizationId]
/// * [intentId] - One intent per correction
/// * [reasonCode]
/// * [receiptRef] - Authentic correction receipt reference
/// * [correctionDigest] - sha256 of the corrected dataset
@BuiltValue()
abstract class AlumniOutcomesRegulatorCorrectionDto
    implements
        Built<
          AlumniOutcomesRegulatorCorrectionDto,
          AlumniOutcomesRegulatorCorrectionDtoBuilder
        > {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// One intent per correction
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason_code')
  AlumniOutcomesRegulatorCorrectionDtoReasonCodeEnum get reasonCode;
  // enum reasonCodeEnum {  DATA_ERROR,  REGULATOR_REQUEST,  CONSENT_WITHDRAWN,  SCHEMA_CORRECTION,  };

  /// Authentic correction receipt reference
  @BuiltValueField(wireName: r'receipt_ref')
  String get receiptRef;

  /// sha256 of the corrected dataset
  @BuiltValueField(wireName: r'correction_digest')
  String get correctionDigest;

  AlumniOutcomesRegulatorCorrectionDto._();

  factory AlumniOutcomesRegulatorCorrectionDto([
    void updates(AlumniOutcomesRegulatorCorrectionDtoBuilder b),
  ]) = _$AlumniOutcomesRegulatorCorrectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOutcomesRegulatorCorrectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOutcomesRegulatorCorrectionDto> get serializer =>
      _$AlumniOutcomesRegulatorCorrectionDtoSerializer();
}

class _$AlumniOutcomesRegulatorCorrectionDtoSerializer
    implements PrimitiveSerializer<AlumniOutcomesRegulatorCorrectionDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOutcomesRegulatorCorrectionDto,
    _$AlumniOutcomesRegulatorCorrectionDto,
  ];

  @override
  final String wireName = r'AlumniOutcomesRegulatorCorrectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOutcomesRegulatorCorrectionDto object, {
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
    yield r'reason_code';
    yield serializers.serialize(
      object.reasonCode,
      specifiedType: const FullType(
        AlumniOutcomesRegulatorCorrectionDtoReasonCodeEnum,
      ),
    );
    yield r'receipt_ref';
    yield serializers.serialize(
      object.receiptRef,
      specifiedType: const FullType(String),
    );
    yield r'correction_digest';
    yield serializers.serialize(
      object.correctionDigest,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOutcomesRegulatorCorrectionDto object, {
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
    required AlumniOutcomesRegulatorCorrectionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'reason_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniOutcomesRegulatorCorrectionDtoReasonCodeEnum,
                    ),
                  )
                  as AlumniOutcomesRegulatorCorrectionDtoReasonCodeEnum;
          result.reasonCode = valueDes;
          break;
        case r'receipt_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receiptRef = valueDes;
          break;
        case r'correction_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.correctionDigest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOutcomesRegulatorCorrectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOutcomesRegulatorCorrectionDtoBuilder();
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

class AlumniOutcomesRegulatorCorrectionDtoReasonCodeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DATA_ERROR')
  static const AlumniOutcomesRegulatorCorrectionDtoReasonCodeEnum DATA_ERROR =
      _$alumniOutcomesRegulatorCorrectionDtoReasonCodeEnum_DATA_ERROR;
  @BuiltValueEnumConst(wireName: r'REGULATOR_REQUEST')
  static const AlumniOutcomesRegulatorCorrectionDtoReasonCodeEnum
  REGULATOR_REQUEST =
      _$alumniOutcomesRegulatorCorrectionDtoReasonCodeEnum_REGULATOR_REQUEST;
  @BuiltValueEnumConst(wireName: r'CONSENT_WITHDRAWN')
  static const AlumniOutcomesRegulatorCorrectionDtoReasonCodeEnum
  CONSENT_WITHDRAWN =
      _$alumniOutcomesRegulatorCorrectionDtoReasonCodeEnum_CONSENT_WITHDRAWN;
  @BuiltValueEnumConst(wireName: r'SCHEMA_CORRECTION')
  static const AlumniOutcomesRegulatorCorrectionDtoReasonCodeEnum
  SCHEMA_CORRECTION =
      _$alumniOutcomesRegulatorCorrectionDtoReasonCodeEnum_SCHEMA_CORRECTION;

  static Serializer<AlumniOutcomesRegulatorCorrectionDtoReasonCodeEnum>
  get serializer =>
      _$alumniOutcomesRegulatorCorrectionDtoReasonCodeEnumSerializer;

  const AlumniOutcomesRegulatorCorrectionDtoReasonCodeEnum._(String name)
    : super(name);

  static BuiltSet<AlumniOutcomesRegulatorCorrectionDtoReasonCodeEnum>
  get values => _$alumniOutcomesRegulatorCorrectionDtoReasonCodeEnumValues;
  static AlumniOutcomesRegulatorCorrectionDtoReasonCodeEnum valueOf(
    String name,
  ) => _$alumniOutcomesRegulatorCorrectionDtoReasonCodeEnumValueOf(name);
}
