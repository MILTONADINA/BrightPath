//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_rights_intake_acknowledgement_dto.g.dart';

/// PrivacyRightsIntakeAcknowledgementDto
///
/// Properties:
/// * [caseRef]
/// * [status]
@BuiltValue()
abstract class PrivacyRightsIntakeAcknowledgementDto
    implements
        Built<
          PrivacyRightsIntakeAcknowledgementDto,
          PrivacyRightsIntakeAcknowledgementDtoBuilder
        > {
  @BuiltValueField(wireName: r'caseRef')
  String get caseRef;

  @BuiltValueField(wireName: r'status')
  PrivacyRightsIntakeAcknowledgementDtoStatusEnum get status;
  // enum statusEnum {  RECEIVED,  };

  PrivacyRightsIntakeAcknowledgementDto._();

  factory PrivacyRightsIntakeAcknowledgementDto([
    void updates(PrivacyRightsIntakeAcknowledgementDtoBuilder b),
  ]) = _$PrivacyRightsIntakeAcknowledgementDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyRightsIntakeAcknowledgementDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyRightsIntakeAcknowledgementDto> get serializer =>
      _$PrivacyRightsIntakeAcknowledgementDtoSerializer();
}

class _$PrivacyRightsIntakeAcknowledgementDtoSerializer
    implements PrimitiveSerializer<PrivacyRightsIntakeAcknowledgementDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyRightsIntakeAcknowledgementDto,
    _$PrivacyRightsIntakeAcknowledgementDto,
  ];

  @override
  final String wireName = r'PrivacyRightsIntakeAcknowledgementDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyRightsIntakeAcknowledgementDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'caseRef';
    yield serializers.serialize(
      object.caseRef,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        PrivacyRightsIntakeAcknowledgementDtoStatusEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyRightsIntakeAcknowledgementDto object, {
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
    required PrivacyRightsIntakeAcknowledgementDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'caseRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.caseRef = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              PrivacyRightsIntakeAcknowledgementDtoStatusEnum,
            ),
          ) as PrivacyRightsIntakeAcknowledgementDtoStatusEnum;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyRightsIntakeAcknowledgementDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyRightsIntakeAcknowledgementDtoBuilder();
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

class PrivacyRightsIntakeAcknowledgementDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'RECEIVED')
  static const PrivacyRightsIntakeAcknowledgementDtoStatusEnum RECEIVED =
      _$privacyRightsIntakeAcknowledgementDtoStatusEnum_RECEIVED;

  static Serializer<PrivacyRightsIntakeAcknowledgementDtoStatusEnum>
  get serializer => _$privacyRightsIntakeAcknowledgementDtoStatusEnumSerializer;

  const PrivacyRightsIntakeAcknowledgementDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<PrivacyRightsIntakeAcknowledgementDtoStatusEnum> get values =>
      _$privacyRightsIntakeAcknowledgementDtoStatusEnumValues;
  static PrivacyRightsIntakeAcknowledgementDtoStatusEnum valueOf(String name) =>
      _$privacyRightsIntakeAcknowledgementDtoStatusEnumValueOf(name);
}
