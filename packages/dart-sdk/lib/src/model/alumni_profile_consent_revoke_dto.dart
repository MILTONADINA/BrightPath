//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_profile_consent_revoke_dto.g.dart';

/// AlumniProfileConsentRevokeDto
///
/// Properties:
/// * [intentId] - Client intent identifier for replay
/// * [expectedVersion] - Version the client last read (0 when none exists)
@BuiltValue()
abstract class AlumniProfileConsentRevokeDto
    implements
        Built<
          AlumniProfileConsentRevokeDto,
          AlumniProfileConsentRevokeDtoBuilder
        > {
  /// Client intent identifier for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Version the client last read (0 when none exists)
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  AlumniProfileConsentRevokeDto._();

  factory AlumniProfileConsentRevokeDto([
    void updates(AlumniProfileConsentRevokeDtoBuilder b),
  ]) = _$AlumniProfileConsentRevokeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniProfileConsentRevokeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniProfileConsentRevokeDto> get serializer =>
      _$AlumniProfileConsentRevokeDtoSerializer();
}

class _$AlumniProfileConsentRevokeDtoSerializer
    implements PrimitiveSerializer<AlumniProfileConsentRevokeDto> {
  @override
  final Iterable<Type> types = const [
    AlumniProfileConsentRevokeDto,
    _$AlumniProfileConsentRevokeDto,
  ];

  @override
  final String wireName = r'AlumniProfileConsentRevokeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniProfileConsentRevokeDto object, {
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
    AlumniProfileConsentRevokeDto object, {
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
    required AlumniProfileConsentRevokeDtoBuilder result,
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
  AlumniProfileConsentRevokeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniProfileConsentRevokeDtoBuilder();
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
