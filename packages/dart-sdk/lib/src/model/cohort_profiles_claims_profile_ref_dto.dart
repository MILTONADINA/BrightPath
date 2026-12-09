//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_profiles_claims_profile_ref_dto.g.dart';

/// CohortProfilesClaimsProfileRefDto
///
/// Properties:
/// * [profileKey]
/// * [version]
@BuiltValue()
abstract class CohortProfilesClaimsProfileRefDto
    implements
        Built<
          CohortProfilesClaimsProfileRefDto,
          CohortProfilesClaimsProfileRefDtoBuilder
        > {
  @BuiltValueField(wireName: r'profile_key')
  String get profileKey;

  @BuiltValueField(wireName: r'version')
  num get version;

  CohortProfilesClaimsProfileRefDto._();

  factory CohortProfilesClaimsProfileRefDto([
    void updates(CohortProfilesClaimsProfileRefDtoBuilder b),
  ]) = _$CohortProfilesClaimsProfileRefDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortProfilesClaimsProfileRefDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortProfilesClaimsProfileRefDto> get serializer =>
      _$CohortProfilesClaimsProfileRefDtoSerializer();
}

class _$CohortProfilesClaimsProfileRefDtoSerializer
    implements PrimitiveSerializer<CohortProfilesClaimsProfileRefDto> {
  @override
  final Iterable<Type> types = const [
    CohortProfilesClaimsProfileRefDto,
    _$CohortProfilesClaimsProfileRefDto,
  ];

  @override
  final String wireName = r'CohortProfilesClaimsProfileRefDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortProfilesClaimsProfileRefDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'profile_key';
    yield serializers.serialize(
      object.profileKey,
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
    CohortProfilesClaimsProfileRefDto object, {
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
    required CohortProfilesClaimsProfileRefDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'profile_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.profileKey = valueDes;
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
  CohortProfilesClaimsProfileRefDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortProfilesClaimsProfileRefDtoBuilder();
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
