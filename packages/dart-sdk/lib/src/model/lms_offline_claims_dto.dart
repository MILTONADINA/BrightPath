//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_offline_journey_evidence_dto.dart';
import 'package:brightpath_api/src/model/lms_offline_claim_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_offline_claims_dto.g.dart';

/// LmsOfflineClaimsDto
///
/// Properties:
/// * [profileId]
/// * [claims]
/// * [journeys]
@BuiltValue()
abstract class LmsOfflineClaimsDto
    implements Built<LmsOfflineClaimsDto, LmsOfflineClaimsDtoBuilder> {
  @BuiltValueField(wireName: r'profile_id')
  String get profileId;

  @BuiltValueField(wireName: r'claims')
  BuiltList<LmsOfflineClaimDto> get claims;

  @BuiltValueField(wireName: r'journeys')
  BuiltList<LmsOfflineJourneyEvidenceDto> get journeys;

  LmsOfflineClaimsDto._();

  factory LmsOfflineClaimsDto([void updates(LmsOfflineClaimsDtoBuilder b)]) =
      _$LmsOfflineClaimsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsOfflineClaimsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsOfflineClaimsDto> get serializer =>
      _$LmsOfflineClaimsDtoSerializer();
}

class _$LmsOfflineClaimsDtoSerializer
    implements PrimitiveSerializer<LmsOfflineClaimsDto> {
  @override
  final Iterable<Type> types = const [
    LmsOfflineClaimsDto,
    _$LmsOfflineClaimsDto,
  ];

  @override
  final String wireName = r'LmsOfflineClaimsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsOfflineClaimsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'profile_id';
    yield serializers.serialize(
      object.profileId,
      specifiedType: const FullType(String),
    );
    yield r'claims';
    yield serializers.serialize(
      object.claims,
      specifiedType: const FullType(BuiltList, [FullType(LmsOfflineClaimDto)]),
    );
    yield r'journeys';
    yield serializers.serialize(
      object.journeys,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsOfflineJourneyEvidenceDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsOfflineClaimsDto object, {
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
    required LmsOfflineClaimsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'profile_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.profileId = valueDes;
          break;
        case r'claims':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsOfflineClaimDto),
                    ]),
                  )
                  as BuiltList<LmsOfflineClaimDto>;
          result.claims.replace(valueDes);
          break;
        case r'journeys':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsOfflineJourneyEvidenceDto),
                    ]),
                  )
                  as BuiltList<LmsOfflineJourneyEvidenceDto>;
          result.journeys.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsOfflineClaimsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsOfflineClaimsDtoBuilder();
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
