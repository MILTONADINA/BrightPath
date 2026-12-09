//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/cohort_profiles_claim_text_block_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_profiles_check_claims_dto.g.dart';

/// CohortProfilesCheckClaimsDto
///
/// Properties:
/// * [profileKey] - Release profile whose latest cells are the reference
/// * [blocks]
@BuiltValue()
abstract class CohortProfilesCheckClaimsDto
    implements
        Built<
          CohortProfilesCheckClaimsDto,
          CohortProfilesCheckClaimsDtoBuilder
        > {
  /// Release profile whose latest cells are the reference
  @BuiltValueField(wireName: r'profile_key')
  String get profileKey;

  @BuiltValueField(wireName: r'blocks')
  BuiltList<CohortProfilesClaimTextBlockDto> get blocks;

  CohortProfilesCheckClaimsDto._();

  factory CohortProfilesCheckClaimsDto([
    void updates(CohortProfilesCheckClaimsDtoBuilder b),
  ]) = _$CohortProfilesCheckClaimsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortProfilesCheckClaimsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortProfilesCheckClaimsDto> get serializer =>
      _$CohortProfilesCheckClaimsDtoSerializer();
}

class _$CohortProfilesCheckClaimsDtoSerializer
    implements PrimitiveSerializer<CohortProfilesCheckClaimsDto> {
  @override
  final Iterable<Type> types = const [
    CohortProfilesCheckClaimsDto,
    _$CohortProfilesCheckClaimsDto,
  ];

  @override
  final String wireName = r'CohortProfilesCheckClaimsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortProfilesCheckClaimsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'profile_key';
    yield serializers.serialize(
      object.profileKey,
      specifiedType: const FullType(String),
    );
    yield r'blocks';
    yield serializers.serialize(
      object.blocks,
      specifiedType: const FullType(BuiltList, [
        FullType(CohortProfilesClaimTextBlockDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortProfilesCheckClaimsDto object, {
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
    required CohortProfilesCheckClaimsDtoBuilder result,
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
        case r'blocks':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(CohortProfilesClaimTextBlockDto),
                    ]),
                  )
                  as BuiltList<CohortProfilesClaimTextBlockDto>;
          result.blocks.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortProfilesCheckClaimsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortProfilesCheckClaimsDtoBuilder();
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
