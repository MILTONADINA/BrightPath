//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_placement_log_claim_state_response_dto.g.dart';

/// TvetPlacementLogClaimStateResponseDto
///
/// Properties:
/// * [entryId]
/// * [entryVersion]
/// * [claimState]
/// * [learnerAttested]
/// * [supervisorAttested]
/// * [openDisputeId]
/// * [supervisorAttestationPending]
@BuiltValue()
abstract class TvetPlacementLogClaimStateResponseDto
    implements
        Built<
          TvetPlacementLogClaimStateResponseDto,
          TvetPlacementLogClaimStateResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'entry_id')
  String get entryId;

  @BuiltValueField(wireName: r'entry_version')
  num get entryVersion;

  @BuiltValueField(wireName: r'claim_state')
  TvetPlacementLogClaimStateResponseDtoClaimStateEnum get claimState;
  // enum claimStateEnum {  claimed,  attested_by_learner,  attested_by_supervisor,  disputed,  superseded,  };

  @BuiltValueField(wireName: r'learner_attested')
  bool get learnerAttested;

  @BuiltValueField(wireName: r'supervisor_attested')
  bool get supervisorAttested;

  @BuiltValueField(wireName: r'open_dispute_id')
  String? get openDisputeId;

  @BuiltValueField(wireName: r'supervisor_attestation_pending')
  bool get supervisorAttestationPending;

  TvetPlacementLogClaimStateResponseDto._();

  factory TvetPlacementLogClaimStateResponseDto([
    void updates(TvetPlacementLogClaimStateResponseDtoBuilder b),
  ]) = _$TvetPlacementLogClaimStateResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetPlacementLogClaimStateResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetPlacementLogClaimStateResponseDto> get serializer =>
      _$TvetPlacementLogClaimStateResponseDtoSerializer();
}

class _$TvetPlacementLogClaimStateResponseDtoSerializer
    implements PrimitiveSerializer<TvetPlacementLogClaimStateResponseDto> {
  @override
  final Iterable<Type> types = const [
    TvetPlacementLogClaimStateResponseDto,
    _$TvetPlacementLogClaimStateResponseDto,
  ];

  @override
  final String wireName = r'TvetPlacementLogClaimStateResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetPlacementLogClaimStateResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'entry_id';
    yield serializers.serialize(
      object.entryId,
      specifiedType: const FullType(String),
    );
    yield r'entry_version';
    yield serializers.serialize(
      object.entryVersion,
      specifiedType: const FullType(num),
    );
    yield r'claim_state';
    yield serializers.serialize(
      object.claimState,
      specifiedType: const FullType(
        TvetPlacementLogClaimStateResponseDtoClaimStateEnum,
      ),
    );
    yield r'learner_attested';
    yield serializers.serialize(
      object.learnerAttested,
      specifiedType: const FullType(bool),
    );
    yield r'supervisor_attested';
    yield serializers.serialize(
      object.supervisorAttested,
      specifiedType: const FullType(bool),
    );
    yield r'open_dispute_id';
    yield object.openDisputeId == null
        ? null
        : serializers.serialize(
            object.openDisputeId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'supervisor_attestation_pending';
    yield serializers.serialize(
      object.supervisorAttestationPending,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetPlacementLogClaimStateResponseDto object, {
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
    required TvetPlacementLogClaimStateResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'entry_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.entryId = valueDes;
          break;
        case r'entry_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.entryVersion = valueDes;
          break;
        case r'claim_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TvetPlacementLogClaimStateResponseDtoClaimStateEnum,
                    ),
                  )
                  as TvetPlacementLogClaimStateResponseDtoClaimStateEnum;
          result.claimState = valueDes;
          break;
        case r'learner_attested':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.learnerAttested = valueDes;
          break;
        case r'supervisor_attested':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.supervisorAttested = valueDes;
          break;
        case r'open_dispute_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.openDisputeId = valueDes;
          break;
        case r'supervisor_attestation_pending':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.supervisorAttestationPending = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetPlacementLogClaimStateResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetPlacementLogClaimStateResponseDtoBuilder();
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

class TvetPlacementLogClaimStateResponseDtoClaimStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'claimed')
  static const TvetPlacementLogClaimStateResponseDtoClaimStateEnum claimed =
      _$tvetPlacementLogClaimStateResponseDtoClaimStateEnum_claimed;
  @BuiltValueEnumConst(wireName: r'attested_by_learner')
  static const TvetPlacementLogClaimStateResponseDtoClaimStateEnum
  attestedByLearner =
      _$tvetPlacementLogClaimStateResponseDtoClaimStateEnum_attestedByLearner;
  @BuiltValueEnumConst(wireName: r'attested_by_supervisor')
  static const TvetPlacementLogClaimStateResponseDtoClaimStateEnum
  attestedBySupervisor =
      _$tvetPlacementLogClaimStateResponseDtoClaimStateEnum_attestedBySupervisor;
  @BuiltValueEnumConst(wireName: r'disputed')
  static const TvetPlacementLogClaimStateResponseDtoClaimStateEnum disputed =
      _$tvetPlacementLogClaimStateResponseDtoClaimStateEnum_disputed;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const TvetPlacementLogClaimStateResponseDtoClaimStateEnum superseded =
      _$tvetPlacementLogClaimStateResponseDtoClaimStateEnum_superseded;

  static Serializer<TvetPlacementLogClaimStateResponseDtoClaimStateEnum>
  get serializer =>
      _$tvetPlacementLogClaimStateResponseDtoClaimStateEnumSerializer;

  const TvetPlacementLogClaimStateResponseDtoClaimStateEnum._(String name)
    : super(name);

  static BuiltSet<TvetPlacementLogClaimStateResponseDtoClaimStateEnum>
  get values => _$tvetPlacementLogClaimStateResponseDtoClaimStateEnumValues;
  static TvetPlacementLogClaimStateResponseDtoClaimStateEnum valueOf(
    String name,
  ) => _$tvetPlacementLogClaimStateResponseDtoClaimStateEnumValueOf(name);
}
