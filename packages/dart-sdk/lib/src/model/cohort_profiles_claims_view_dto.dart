//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/cohort_profiles_claim_cell_dto.dart';
import 'package:brightpath_api/src/model/cohort_profiles_claims_profile_ref_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_profiles_claims_view_dto.g.dart';

/// CohortProfilesClaimsViewDto
///
/// Properties:
/// * [profile]
/// * [cells]
@BuiltValue()
abstract class CohortProfilesClaimsViewDto
    implements
        Built<CohortProfilesClaimsViewDto, CohortProfilesClaimsViewDtoBuilder> {
  @BuiltValueField(wireName: r'profile')
  CohortProfilesClaimsProfileRefDto? get profile;

  @BuiltValueField(wireName: r'cells')
  BuiltList<CohortProfilesClaimCellDto> get cells;

  CohortProfilesClaimsViewDto._();

  factory CohortProfilesClaimsViewDto([
    void updates(CohortProfilesClaimsViewDtoBuilder b),
  ]) = _$CohortProfilesClaimsViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortProfilesClaimsViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortProfilesClaimsViewDto> get serializer =>
      _$CohortProfilesClaimsViewDtoSerializer();
}

class _$CohortProfilesClaimsViewDtoSerializer
    implements PrimitiveSerializer<CohortProfilesClaimsViewDto> {
  @override
  final Iterable<Type> types = const [
    CohortProfilesClaimsViewDto,
    _$CohortProfilesClaimsViewDto,
  ];

  @override
  final String wireName = r'CohortProfilesClaimsViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortProfilesClaimsViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'profile';
    yield object.profile == null
        ? null
        : serializers.serialize(
            object.profile,
            specifiedType: const FullType.nullable(
              CohortProfilesClaimsProfileRefDto,
            ),
          );
    yield r'cells';
    yield serializers.serialize(
      object.cells,
      specifiedType: const FullType(BuiltList, [
        FullType(CohortProfilesClaimCellDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortProfilesClaimsViewDto object, {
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
    required CohortProfilesClaimsViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'profile':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      CohortProfilesClaimsProfileRefDto,
                    ),
                  )
                  as CohortProfilesClaimsProfileRefDto?;
          if (valueDes == null) continue;
          result.profile.replace(valueDes);
          break;
        case r'cells':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(CohortProfilesClaimCellDto),
                    ]),
                  )
                  as BuiltList<CohortProfilesClaimCellDto>;
          result.cells.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortProfilesClaimsViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortProfilesClaimsViewDtoBuilder();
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
