//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/consent_preferences_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_consents_dto.g.dart';

/// UpdateConsentsDto
///
/// Properties:
/// * [consents] - Consent preferences object
@BuiltValue()
abstract class UpdateConsentsDto
    implements Built<UpdateConsentsDto, UpdateConsentsDtoBuilder> {
  /// Consent preferences object
  @BuiltValueField(wireName: r'consents')
  ConsentPreferencesDto get consents;

  UpdateConsentsDto._();

  factory UpdateConsentsDto([void updates(UpdateConsentsDtoBuilder b)]) =
      _$UpdateConsentsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateConsentsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateConsentsDto> get serializer =>
      _$UpdateConsentsDtoSerializer();
}

class _$UpdateConsentsDtoSerializer
    implements PrimitiveSerializer<UpdateConsentsDto> {
  @override
  final Iterable<Type> types = const [UpdateConsentsDto, _$UpdateConsentsDto];

  @override
  final String wireName = r'UpdateConsentsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateConsentsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'consents';
    yield serializers.serialize(
      object.consents,
      specifiedType: const FullType(ConsentPreferencesDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateConsentsDto object, {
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
    required UpdateConsentsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'consents':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(ConsentPreferencesDto),
                  )
                  as ConsentPreferencesDto;
          result.consents.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateConsentsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateConsentsDtoBuilder();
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
