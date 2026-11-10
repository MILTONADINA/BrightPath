//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/membership_batch_outcome_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'membership_batch_response_dto.g.dart';

/// MembershipBatchResponseDto
///
/// Properties:
/// * [created] - Memberships created by this request
/// * [alreadyRecorded] - Items already recorded under the same intent
/// * [alreadyMember] - Items that already held a live membership
/// * [refused] - Items not written
/// * [memberships] - One outcome per request item, in request order
@BuiltValue()
abstract class MembershipBatchResponseDto
    implements
        Built<MembershipBatchResponseDto, MembershipBatchResponseDtoBuilder> {
  /// Memberships created by this request
  @BuiltValueField(wireName: r'created')
  num get created;

  /// Items already recorded under the same intent
  @BuiltValueField(wireName: r'already_recorded')
  num get alreadyRecorded;

  /// Items that already held a live membership
  @BuiltValueField(wireName: r'already_member')
  num get alreadyMember;

  /// Items not written
  @BuiltValueField(wireName: r'refused')
  num get refused;

  /// One outcome per request item, in request order
  @BuiltValueField(wireName: r'memberships')
  BuiltList<MembershipBatchOutcomeDto> get memberships;

  MembershipBatchResponseDto._();

  factory MembershipBatchResponseDto([
    void updates(MembershipBatchResponseDtoBuilder b),
  ]) = _$MembershipBatchResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MembershipBatchResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MembershipBatchResponseDto> get serializer =>
      _$MembershipBatchResponseDtoSerializer();
}

class _$MembershipBatchResponseDtoSerializer
    implements PrimitiveSerializer<MembershipBatchResponseDto> {
  @override
  final Iterable<Type> types = const [
    MembershipBatchResponseDto,
    _$MembershipBatchResponseDto,
  ];

  @override
  final String wireName = r'MembershipBatchResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MembershipBatchResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'created';
    yield serializers.serialize(
      object.created,
      specifiedType: const FullType(num),
    );
    yield r'already_recorded';
    yield serializers.serialize(
      object.alreadyRecorded,
      specifiedType: const FullType(num),
    );
    yield r'already_member';
    yield serializers.serialize(
      object.alreadyMember,
      specifiedType: const FullType(num),
    );
    yield r'refused';
    yield serializers.serialize(
      object.refused,
      specifiedType: const FullType(num),
    );
    yield r'memberships';
    yield serializers.serialize(
      object.memberships,
      specifiedType: const FullType(BuiltList, [
        FullType(MembershipBatchOutcomeDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    MembershipBatchResponseDto object, {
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
    required MembershipBatchResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'created':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.created = valueDes;
          break;
        case r'already_recorded':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.alreadyRecorded = valueDes;
          break;
        case r'already_member':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.alreadyMember = valueDes;
          break;
        case r'refused':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.refused = valueDes;
          break;
        case r'memberships':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(MembershipBatchOutcomeDto),
            ]),
          ) as BuiltList<MembershipBatchOutcomeDto>;
          result.memberships.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MembershipBatchResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MembershipBatchResponseDtoBuilder();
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
