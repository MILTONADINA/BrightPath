//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_profile_consent_identity_version_dto.g.dart';

/// AlumniProfileConsentIdentityVersionDto
///
/// Properties:
/// * [alumniId]
/// * [version]
@BuiltValue()
abstract class AlumniProfileConsentIdentityVersionDto
    implements
        Built<
          AlumniProfileConsentIdentityVersionDto,
          AlumniProfileConsentIdentityVersionDtoBuilder
        > {
  @BuiltValueField(wireName: r'alumni_id')
  String get alumniId;

  @BuiltValueField(wireName: r'version')
  num get version;

  AlumniProfileConsentIdentityVersionDto._();

  factory AlumniProfileConsentIdentityVersionDto([
    void updates(AlumniProfileConsentIdentityVersionDtoBuilder b),
  ]) = _$AlumniProfileConsentIdentityVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniProfileConsentIdentityVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniProfileConsentIdentityVersionDto> get serializer =>
      _$AlumniProfileConsentIdentityVersionDtoSerializer();
}

class _$AlumniProfileConsentIdentityVersionDtoSerializer
    implements PrimitiveSerializer<AlumniProfileConsentIdentityVersionDto> {
  @override
  final Iterable<Type> types = const [
    AlumniProfileConsentIdentityVersionDto,
    _$AlumniProfileConsentIdentityVersionDto,
  ];

  @override
  final String wireName = r'AlumniProfileConsentIdentityVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniProfileConsentIdentityVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'alumni_id';
    yield serializers.serialize(
      object.alumniId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniProfileConsentIdentityVersionDto object, {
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
    required AlumniProfileConsentIdentityVersionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'alumni_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.alumniId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniProfileConsentIdentityVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniProfileConsentIdentityVersionDtoBuilder();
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
