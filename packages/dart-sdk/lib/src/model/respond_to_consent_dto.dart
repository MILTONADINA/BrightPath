//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'respond_to_consent_dto.g.dart';

/// RespondToConsentDto
///
/// Properties:
/// * [response] - Consent response
@BuiltValue()
abstract class RespondToConsentDto
    implements Built<RespondToConsentDto, RespondToConsentDtoBuilder> {
  /// Consent response
  @BuiltValueField(wireName: r'response')
  RespondToConsentDtoResponseEnum get response;
  // enum responseEnum {  approved,  denied,  };

  RespondToConsentDto._();

  factory RespondToConsentDto([void updates(RespondToConsentDtoBuilder b)]) =
      _$RespondToConsentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RespondToConsentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RespondToConsentDto> get serializer =>
      _$RespondToConsentDtoSerializer();
}

class _$RespondToConsentDtoSerializer
    implements PrimitiveSerializer<RespondToConsentDto> {
  @override
  final Iterable<Type> types = const [
    RespondToConsentDto,
    _$RespondToConsentDto,
  ];

  @override
  final String wireName = r'RespondToConsentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RespondToConsentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'response';
    yield serializers.serialize(
      object.response,
      specifiedType: const FullType(RespondToConsentDtoResponseEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RespondToConsentDto object, {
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
    required RespondToConsentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'response':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RespondToConsentDtoResponseEnum,
                    ),
                  )
                  as RespondToConsentDtoResponseEnum;
          result.response = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RespondToConsentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RespondToConsentDtoBuilder();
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

class RespondToConsentDtoResponseEnum extends EnumClass {
  /// Consent response
  @BuiltValueEnumConst(wireName: r'approved')
  static const RespondToConsentDtoResponseEnum approved =
      _$respondToConsentDtoResponseEnum_approved;

  /// Consent response
  @BuiltValueEnumConst(wireName: r'denied')
  static const RespondToConsentDtoResponseEnum denied =
      _$respondToConsentDtoResponseEnum_denied;

  static Serializer<RespondToConsentDtoResponseEnum> get serializer =>
      _$respondToConsentDtoResponseEnumSerializer;

  const RespondToConsentDtoResponseEnum._(String name) : super(name);

  static BuiltSet<RespondToConsentDtoResponseEnum> get values =>
      _$respondToConsentDtoResponseEnumValues;
  static RespondToConsentDtoResponseEnum valueOf(String name) =>
      _$respondToConsentDtoResponseEnumValueOf(name);
}
