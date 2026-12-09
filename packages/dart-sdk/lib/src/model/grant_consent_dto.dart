//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grant_consent_dto.g.dart';

/// GrantConsentDto
///
/// Properties:
/// * [type] - Consent type (e.g. analytics, marketing, data_processing)
@BuiltValue()
abstract class GrantConsentDto
    implements Built<GrantConsentDto, GrantConsentDtoBuilder> {
  /// Consent type (e.g. analytics, marketing, data_processing)
  @BuiltValueField(wireName: r'type')
  String get type;

  GrantConsentDto._();

  factory GrantConsentDto([void updates(GrantConsentDtoBuilder b)]) =
      _$GrantConsentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GrantConsentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GrantConsentDto> get serializer =>
      _$GrantConsentDtoSerializer();
}

class _$GrantConsentDtoSerializer
    implements PrimitiveSerializer<GrantConsentDto> {
  @override
  final Iterable<Type> types = const [GrantConsentDto, _$GrantConsentDto];

  @override
  final String wireName = r'GrantConsentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GrantConsentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GrantConsentDto object, {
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
    required GrantConsentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.type = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GrantConsentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GrantConsentDtoBuilder();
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
