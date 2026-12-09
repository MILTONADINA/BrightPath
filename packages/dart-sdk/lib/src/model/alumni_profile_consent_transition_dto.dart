//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_profile_consent_transition_dto.g.dart';

/// AlumniProfileConsentTransitionDto
///
/// Properties:
/// * [intentId] - Client intent identifier for replay
/// * [expectedVersion] - Version the client last read (0 when none exists)
@BuiltValue()
abstract class AlumniProfileConsentTransitionDto
    implements
        Built<
          AlumniProfileConsentTransitionDto,
          AlumniProfileConsentTransitionDtoBuilder
        > {
  /// Client intent identifier for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Version the client last read (0 when none exists)
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  AlumniProfileConsentTransitionDto._();

  factory AlumniProfileConsentTransitionDto([
    void updates(AlumniProfileConsentTransitionDtoBuilder b),
  ]) = _$AlumniProfileConsentTransitionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniProfileConsentTransitionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniProfileConsentTransitionDto> get serializer =>
      _$AlumniProfileConsentTransitionDtoSerializer();
}

class _$AlumniProfileConsentTransitionDtoSerializer
    implements PrimitiveSerializer<AlumniProfileConsentTransitionDto> {
  @override
  final Iterable<Type> types = const [
    AlumniProfileConsentTransitionDto,
    _$AlumniProfileConsentTransitionDto,
  ];

  @override
  final String wireName = r'AlumniProfileConsentTransitionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniProfileConsentTransitionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniProfileConsentTransitionDto object, {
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
    required AlumniProfileConsentTransitionDtoBuilder result,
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
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniProfileConsentTransitionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniProfileConsentTransitionDtoBuilder();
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
