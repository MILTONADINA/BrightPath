//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_consent_dto.g.dart';

/// UpdateConsentDto
///
/// Properties:
/// * [granted] - Whether the consent is granted
@BuiltValue()
abstract class UpdateConsentDto
    implements Built<UpdateConsentDto, UpdateConsentDtoBuilder> {
  /// Whether the consent is granted
  @BuiltValueField(wireName: r'granted')
  bool get granted;

  UpdateConsentDto._();

  factory UpdateConsentDto([void updates(UpdateConsentDtoBuilder b)]) =
      _$UpdateConsentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateConsentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateConsentDto> get serializer =>
      _$UpdateConsentDtoSerializer();
}

class _$UpdateConsentDtoSerializer
    implements PrimitiveSerializer<UpdateConsentDto> {
  @override
  final Iterable<Type> types = const [UpdateConsentDto, _$UpdateConsentDto];

  @override
  final String wireName = r'UpdateConsentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateConsentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'granted';
    yield serializers.serialize(
      object.granted,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateConsentDto object, {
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
    required UpdateConsentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'granted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.granted = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateConsentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateConsentDtoBuilder();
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
