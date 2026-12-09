//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'correct_application_dto.g.dart';

/// CorrectApplicationDto
///
/// Properties:
/// * [intentId] - Client-generated stable intent identifier for replay
/// * [organizationId] - School leaf organization id
/// * [baseVersion] - Application version the corrector read
/// * [correctionKind] - Closed correction kind
/// * [reason] - Reason for the correction
@BuiltValue()
abstract class CorrectApplicationDto
    implements Built<CorrectApplicationDto, CorrectApplicationDtoBuilder> {
  /// Client-generated stable intent identifier for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// School leaf organization id
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Application version the corrector read
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// Closed correction kind
  @BuiltValueField(wireName: r'correction_kind')
  CorrectApplicationDtoCorrectionKindEnum get correctionKind;
  // enum correctionKindEnum {  EVIDENCE_CHANGED,  IDENTITY_MISTAKEN,  };

  /// Reason for the correction
  @BuiltValueField(wireName: r'reason')
  String get reason;

  CorrectApplicationDto._();

  factory CorrectApplicationDto([
    void updates(CorrectApplicationDtoBuilder b),
  ]) = _$CorrectApplicationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CorrectApplicationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CorrectApplicationDto> get serializer =>
      _$CorrectApplicationDtoSerializer();
}

class _$CorrectApplicationDtoSerializer
    implements PrimitiveSerializer<CorrectApplicationDto> {
  @override
  final Iterable<Type> types = const [
    CorrectApplicationDto,
    _$CorrectApplicationDto,
  ];

  @override
  final String wireName = r'CorrectApplicationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CorrectApplicationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'correction_kind';
    yield serializers.serialize(
      object.correctionKind,
      specifiedType: const FullType(CorrectApplicationDtoCorrectionKindEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CorrectApplicationDto object, {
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
    required CorrectApplicationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'correction_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CorrectApplicationDtoCorrectionKindEnum,
                    ),
                  )
                  as CorrectApplicationDtoCorrectionKindEnum;
          result.correctionKind = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CorrectApplicationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CorrectApplicationDtoBuilder();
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

class CorrectApplicationDtoCorrectionKindEnum extends EnumClass {
  /// Closed correction kind
  @BuiltValueEnumConst(wireName: r'EVIDENCE_CHANGED')
  static const CorrectApplicationDtoCorrectionKindEnum EVIDENCE_CHANGED =
      _$correctApplicationDtoCorrectionKindEnum_EVIDENCE_CHANGED;

  /// Closed correction kind
  @BuiltValueEnumConst(wireName: r'IDENTITY_MISTAKEN')
  static const CorrectApplicationDtoCorrectionKindEnum IDENTITY_MISTAKEN =
      _$correctApplicationDtoCorrectionKindEnum_IDENTITY_MISTAKEN;

  static Serializer<CorrectApplicationDtoCorrectionKindEnum> get serializer =>
      _$correctApplicationDtoCorrectionKindEnumSerializer;

  const CorrectApplicationDtoCorrectionKindEnum._(String name) : super(name);

  static BuiltSet<CorrectApplicationDtoCorrectionKindEnum> get values =>
      _$correctApplicationDtoCorrectionKindEnumValues;
  static CorrectApplicationDtoCorrectionKindEnum valueOf(String name) =>
      _$correctApplicationDtoCorrectionKindEnumValueOf(name);
}
