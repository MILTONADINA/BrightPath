//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/offline_recovery_boundary_dto_offline_capable_portion.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'offline_recovery_boundary_dto.g.dart';

/// OfflineRecoveryBoundaryDto
///
/// Properties:
/// * [profileId]
/// * [profileGeneration]
/// * [offlineCapablePortion]
/// * [recoveryPoint]
/// * [attentionStatesOwner]
/// * [evidenceCohortIds]
@BuiltValue()
abstract class OfflineRecoveryBoundaryDto
    implements
        Built<OfflineRecoveryBoundaryDto, OfflineRecoveryBoundaryDtoBuilder> {
  @BuiltValueField(wireName: r'profile_id')
  String get profileId;

  @BuiltValueField(wireName: r'profile_generation')
  num get profileGeneration;

  @BuiltValueField(wireName: r'offline_capable_portion')
  OfflineRecoveryBoundaryDtoOfflineCapablePortion get offlineCapablePortion;

  @BuiltValueField(wireName: r'recovery_point')
  OfflineRecoveryBoundaryDtoRecoveryPointEnum get recoveryPoint;
  // enum recoveryPointEnum {  none,  server_acknowledged_only,  };

  @BuiltValueField(wireName: r'attention_states_owner')
  OfflineRecoveryBoundaryDtoAttentionStatesOwnerEnum get attentionStatesOwner;
  // enum attentionStatesOwnerEnum {  BPB-API-SYNC,  };

  @BuiltValueField(wireName: r'evidence_cohort_ids')
  BuiltList<String> get evidenceCohortIds;

  OfflineRecoveryBoundaryDto._();

  factory OfflineRecoveryBoundaryDto([
    void updates(OfflineRecoveryBoundaryDtoBuilder b),
  ]) = _$OfflineRecoveryBoundaryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OfflineRecoveryBoundaryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OfflineRecoveryBoundaryDto> get serializer =>
      _$OfflineRecoveryBoundaryDtoSerializer();
}

class _$OfflineRecoveryBoundaryDtoSerializer
    implements PrimitiveSerializer<OfflineRecoveryBoundaryDto> {
  @override
  final Iterable<Type> types = const [
    OfflineRecoveryBoundaryDto,
    _$OfflineRecoveryBoundaryDto,
  ];

  @override
  final String wireName = r'OfflineRecoveryBoundaryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OfflineRecoveryBoundaryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'profile_id';
    yield serializers.serialize(
      object.profileId,
      specifiedType: const FullType(String),
    );
    yield r'profile_generation';
    yield serializers.serialize(
      object.profileGeneration,
      specifiedType: const FullType(num),
    );
    yield r'offline_capable_portion';
    yield serializers.serialize(
      object.offlineCapablePortion,
      specifiedType: const FullType(
        OfflineRecoveryBoundaryDtoOfflineCapablePortion,
      ),
    );
    yield r'recovery_point';
    yield serializers.serialize(
      object.recoveryPoint,
      specifiedType: const FullType(
        OfflineRecoveryBoundaryDtoRecoveryPointEnum,
      ),
    );
    yield r'attention_states_owner';
    yield serializers.serialize(
      object.attentionStatesOwner,
      specifiedType: const FullType(
        OfflineRecoveryBoundaryDtoAttentionStatesOwnerEnum,
      ),
    );
    yield r'evidence_cohort_ids';
    yield serializers.serialize(
      object.evidenceCohortIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OfflineRecoveryBoundaryDto object, {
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
    required OfflineRecoveryBoundaryDtoBuilder result,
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
        case r'profile_generation':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.profileGeneration = valueDes;
          break;
        case r'offline_capable_portion':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      OfflineRecoveryBoundaryDtoOfflineCapablePortion,
                    ),
                  )
                  as OfflineRecoveryBoundaryDtoOfflineCapablePortion;
          result.offlineCapablePortion.replace(valueDes);
          break;
        case r'recovery_point':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      OfflineRecoveryBoundaryDtoRecoveryPointEnum,
                    ),
                  )
                  as OfflineRecoveryBoundaryDtoRecoveryPointEnum;
          result.recoveryPoint = valueDes;
          break;
        case r'attention_states_owner':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      OfflineRecoveryBoundaryDtoAttentionStatesOwnerEnum,
                    ),
                  )
                  as OfflineRecoveryBoundaryDtoAttentionStatesOwnerEnum;
          result.attentionStatesOwner = valueDes;
          break;
        case r'evidence_cohort_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.evidenceCohortIds.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OfflineRecoveryBoundaryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OfflineRecoveryBoundaryDtoBuilder();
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

class OfflineRecoveryBoundaryDtoRecoveryPointEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'none')
  static const OfflineRecoveryBoundaryDtoRecoveryPointEnum none =
      _$offlineRecoveryBoundaryDtoRecoveryPointEnum_none;
  @BuiltValueEnumConst(wireName: r'server_acknowledged_only')
  static const OfflineRecoveryBoundaryDtoRecoveryPointEnum
  serverAcknowledgedOnly =
      _$offlineRecoveryBoundaryDtoRecoveryPointEnum_serverAcknowledgedOnly;

  static Serializer<OfflineRecoveryBoundaryDtoRecoveryPointEnum>
  get serializer => _$offlineRecoveryBoundaryDtoRecoveryPointEnumSerializer;

  const OfflineRecoveryBoundaryDtoRecoveryPointEnum._(String name)
    : super(name);

  static BuiltSet<OfflineRecoveryBoundaryDtoRecoveryPointEnum> get values =>
      _$offlineRecoveryBoundaryDtoRecoveryPointEnumValues;
  static OfflineRecoveryBoundaryDtoRecoveryPointEnum valueOf(String name) =>
      _$offlineRecoveryBoundaryDtoRecoveryPointEnumValueOf(name);
}

class OfflineRecoveryBoundaryDtoAttentionStatesOwnerEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'BPB-API-SYNC')
  static const OfflineRecoveryBoundaryDtoAttentionStatesOwnerEnum BPB_API_SYNC =
      _$offlineRecoveryBoundaryDtoAttentionStatesOwnerEnum_BPB_API_SYNC;

  static Serializer<OfflineRecoveryBoundaryDtoAttentionStatesOwnerEnum>
  get serializer =>
      _$offlineRecoveryBoundaryDtoAttentionStatesOwnerEnumSerializer;

  const OfflineRecoveryBoundaryDtoAttentionStatesOwnerEnum._(String name)
    : super(name);

  static BuiltSet<OfflineRecoveryBoundaryDtoAttentionStatesOwnerEnum>
  get values => _$offlineRecoveryBoundaryDtoAttentionStatesOwnerEnumValues;
  static OfflineRecoveryBoundaryDtoAttentionStatesOwnerEnum valueOf(
    String name,
  ) => _$offlineRecoveryBoundaryDtoAttentionStatesOwnerEnumValueOf(name);
}
